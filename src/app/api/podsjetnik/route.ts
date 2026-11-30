import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { mailConfigured, sendReminder, REMINDER_SUBJECT } from '@/lib/mail';
import { tejlaConfig } from '@/lib/config';

/*
 * Podsjetnik za dovršetak registracije (Matejina odluka, 30.11.2026.): ide
 * onima koji su pozivnicu dobili (invited_at postavljen), a račun u aplikaciji
 * još nisu napravili. Nije na cronu, poziva se ručno.
 *
 * Tko se smatra registriranim: postoji auth korisnik s tom e-mail adresom ILI
 * je njegov waitlist beta token iskorišten (registracija na drugu adresu).
 *
 * Link u mailu: postojeći aktivni, neistekli beta token te adrese se ponovno
 * koristi (poveznica iz prve pozivnice ostaje valjana); inače se kreira novi.
 *
 * Zaštita od duplikata: baza nema oznaku za ovaj mail, pa je default dry run
 * (vraća popis bez slanja); pravo slanje traži body {"send": true}. Ponovljeni
 * poziv sa send:true šalje ponovno svima koji se još nisu registrirali.
 * {"testTo": "adresa"} šalje jedan probni mail bez diranja baze;
 * {"only": [adrese]} ograničava krug na navedene adrese.
 * Bez CRON_SECRET env varijable ruta ne postoji (fail closed).
 */

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BATCH_LIMIT = 100;
const AUTH_PAGE_SIZE = 1000;

function secretMatches(request: NextRequest, secret: string): boolean {
  const given = request.headers.get('x-cron-secret') ?? '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }
  if (!secretMatches(request, secret)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  let body: { send?: boolean; testTo?: string; only?: string[] } = {};
  try {
    const raw = await request.text();
    if (raw) body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ message: 'Neispravan body.' }, { status: 400 });
  }

  if (!mailConfigured()) {
    return NextResponse.json({ message: 'Mail nije konfiguriran.' }, { status: 503 });
  }

  /* Probni mail: pravi sadržaj, nasumičan token koji NIJE u bazi (link javlja
     da pozivnica ne vrijedi), bez ikakvog zapisa. Za pregled dizajna/dostave. */
  if (body.testTo) {
    const dummyToken = randomBytes(32).toString('hex');
    await sendReminder({
      email: body.testTo,
      inviteUrl: `${tejlaConfig.appUrl}/beta-invite/${dummyToken}`,
      unsubscribeToken: dummyToken,
    });
    return NextResponse.json({ test: body.testTo, subject: REMINDER_SUBJECT });
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json({ message: 'Baza nije konfigurirana.' }, { status: 503 });
  }

  const { data: rows, error } = await db
    .from('waitlist_signups')
    .select('id, email, token, invited_at')
    .not('invited_at', 'is', null)
    .order('invited_at', { ascending: true })
    .limit(BATCH_LIMIT);

  if (error) {
    console.error('[podsjetnik] SELECT_FAILED', error.message);
    return NextResponse.json({ message: 'Čitanje liste nije uspjelo.' }, { status: 500 });
  }

  /* Registrirani: svi auth računi (bez obzira na put registracije)... */
  const registered = new Set<string>();
  for (let page = 1; ; page += 1) {
    const { data: users, error: usersError } = await db.auth.admin.listUsers({
      page,
      perPage: AUTH_PAGE_SIZE,
    });
    if (usersError) {
      console.error('[podsjetnik] LIST_USERS_FAILED', usersError.message);
      return NextResponse.json({ message: 'Čitanje korisnika nije uspjelo.' }, { status: 500 });
    }
    for (const user of users.users) {
      if (user.email) registered.add(user.email.toLowerCase());
    }
    if (users.users.length < AUTH_PAGE_SIZE) break;
  }

  /* ...i iskorišteni waitlist tokeni (registracija na drugu e-mail adresu). */
  const { data: usedInvites, error: usedError } = await db
    .from('beta_invites')
    .select('label')
    .eq('status', 'used')
    .like('label', 'waitlist: %');
  if (usedError) {
    console.error('[podsjetnik] USED_INVITES_FAILED', usedError.message);
    return NextResponse.json({ message: 'Čitanje pozivnica nije uspjelo.' }, { status: 500 });
  }
  for (const invite of usedInvites ?? []) {
    registered.add(invite.label.slice('waitlist: '.length).toLowerCase());
  }

  const onlySet = new Set((body.only ?? []).map((e) => e.trim().toLowerCase()));
  const eligible = (rows ?? []).filter(
    (s) =>
      !registered.has(s.email.toLowerCase()) &&
      (onlySet.size === 0 || onlySet.has(s.email.toLowerCase()))
  );

  if (!body.send) {
    return NextResponse.json({
      dryRun: true,
      eligible: eligible.map((s) => ({ email: s.email, invited_at: s.invited_at })),
    });
  }

  const sent: string[] = [];
  const failed: string[] = [];

  for (const signup of eligible) {
    /* Postojeći aktivni token te adrese se ponovno koristi, inače novi. */
    const { data: existing } = await db
      .from('beta_invites')
      .select('token')
      .eq('label', `waitlist: ${signup.email}`)
      .eq('status', 'active')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    let inviteToken = existing?.token ?? null;
    let freshToken = false;
    if (!inviteToken) {
      inviteToken = randomBytes(32).toString('hex');
      freshToken = true;
      const { error: insertError } = await db
        .from('beta_invites')
        .insert({ token: inviteToken, label: `waitlist: ${signup.email}` });
      if (insertError) {
        console.error('[podsjetnik] INVITE_INSERT_FAILED', signup.email, insertError.message);
        failed.push(signup.email);
        continue;
      }
    }

    try {
      await sendReminder({
        email: signup.email,
        inviteUrl: `${tejlaConfig.appUrl}/beta-invite/${inviteToken}`,
        unsubscribeToken: signup.token,
      });
      sent.push(signup.email);
    } catch (mailError) {
      console.error('[podsjetnik] SEND_FAILED', signup.email, mailError);
      /* Novi token bez poslanog maila ne smije ostati aktivan. */
      if (freshToken) {
        await db.from('beta_invites').update({ status: 'revoked' }).eq('token', inviteToken);
      }
      failed.push(signup.email);
    }
    /* Resend dopušta 2 zahtjeva u sekundi: bez pauze rep kruga pada na 429. */
    await new Promise((resolve) => setTimeout(resolve, 600));
  }

  return NextResponse.json({ sent: sent.length, failed, emails: sent });
}
