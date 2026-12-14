import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';
import {
  mailConfigured,
  sendLaunchExisting,
  sendLaunchWaitlist,
  LAUNCH_EXISTING_SUBJECT,
  LAUNCH_WAITLIST_SUBJECT,
} from '@/lib/mail';

/*
 * Lansirni mailovi (javno lansiranje 19.12.2026. u 9:00). Jednokratno, ručno,
 * NIJE na cronu. Dvije skupine u jednom pozivu, međusobno isključive:
 *   - "korisnici": svi registrirani (auth računi), BEZ dječjih računa
 *     (family_users.role = 'child'; mail govori o probi i naplati) -> mail br. 1
 *   - "lista": prijave s waitliste koje se još nisu registrirale -> mail br. 2
 *     (registriran = postoji auth račun s tom adresom ILI je waitlist beta
 *     token iskorišten, ista definicija kao /api/podsjetnik)
 *
 * Zaštita od duplikata: baza nema oznaku za ovaj mail, pa je default dry run
 * (vraća oba popisa bez slanja); pravo slanje traži body {"send": true}.
 * {"testTo": "adresa"} šalje OBA probna maila na tu adresu bez diranja baze;
 * {"only": [adrese]} ograničava krug na navedene adrese (za ponovni krug
 * nakon djelomičnog pada). Bez CRON_SECRET env varijable ruta ne postoji.
 */

export const dynamic = 'force-dynamic';
/* ~35 primatelja x 600 ms pauze stane u minutu; za veće krugove koristiti only. */
export const maxDuration = 60;

const AUTH_PAGE_SIZE = 1000;

function secretMatches(request: NextRequest, secret: string): boolean {
  const given = request.headers.get('x-cron-secret') ?? '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 600));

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

  /* Probni par mailova na jednu adresu, bez diranja baze. */
  if (body.testTo) {
    await sendLaunchExisting({ email: body.testTo });
    await pause();
    await sendLaunchWaitlist({ email: body.testTo, unsubscribeToken: 'probni-token' });
    return NextResponse.json({
      test: body.testTo,
      subjects: [LAUNCH_EXISTING_SUBJECT, LAUNCH_WAITLIST_SUBJECT],
    });
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json({ message: 'Baza nije konfigurirana.' }, { status: 503 });
  }

  /* Svi registrirani: e-mail -> user id. */
  const registered = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    const { data: users, error: usersError } = await db.auth.admin.listUsers({
      page,
      perPage: AUTH_PAGE_SIZE,
    });
    if (usersError) {
      console.error('[lansiranje] LIST_USERS_FAILED', usersError.message);
      return NextResponse.json({ message: 'Čitanje korisnika nije uspjelo.' }, { status: 500 });
    }
    for (const user of users.users) {
      if (user.email) registered.set(user.email.toLowerCase(), user.id);
    }
    if (users.users.length < AUTH_PAGE_SIZE) break;
  }

  /* Dječji računi ne dobivaju mail o probi i naplati. */
  const { data: childRows, error: childError } = await db
    .from('family_users')
    .select('user_id')
    .eq('role', 'child');
  if (childError) {
    console.error('[lansiranje] CHILD_ROLES_FAILED', childError.message);
    return NextResponse.json({ message: 'Čitanje uloga nije uspjelo.' }, { status: 500 });
  }
  const childIds = new Set((childRows ?? []).map((r) => r.user_id as string));

  /* Registriran je i onaj čiji je waitlist token iskorišten na drugoj adresi. */
  const { data: usedInvites, error: usedError } = await db
    .from('beta_invites')
    .select('label')
    .eq('status', 'used')
    .like('label', 'waitlist: %');
  if (usedError) {
    console.error('[lansiranje] USED_INVITES_FAILED', usedError.message);
    return NextResponse.json({ message: 'Čitanje pozivnica nije uspjelo.' }, { status: 500 });
  }
  const usedWaitlist = new Set(
    (usedInvites ?? []).map((i) => i.label.slice('waitlist: '.length).toLowerCase())
  );

  const { data: signups, error: signupsError } = await db
    .from('waitlist_signups')
    .select('email, token')
    .order('created_at', { ascending: true })
    .limit(500);
  if (signupsError) {
    console.error('[lansiranje] SIGNUPS_FAILED', signupsError.message);
    return NextResponse.json({ message: 'Čitanje liste nije uspjelo.' }, { status: 500 });
  }

  const onlySet = new Set((body.only ?? []).map((e) => e.trim().toLowerCase()));
  const inScope = (email: string) => onlySet.size === 0 || onlySet.has(email.toLowerCase());

  const existingUsers = [...registered.entries()]
    .filter(([, userId]) => !childIds.has(userId))
    .map(([email]) => email)
    .filter(inScope)
    .sort();

  const waitlistPending = (signups ?? [])
    .filter(
      (s) => !registered.has(s.email.toLowerCase()) && !usedWaitlist.has(s.email.toLowerCase())
    )
    .filter((s) => inScope(s.email));

  if (!body.send) {
    return NextResponse.json({
      dryRun: true,
      korisnici: existingUsers,
      lista: waitlistPending.map((s) => s.email),
    });
  }

  const sent = { korisnici: [] as string[], lista: [] as string[] };
  const failed = { korisnici: [] as string[], lista: [] as string[] };

  for (const email of existingUsers) {
    try {
      await sendLaunchExisting({ email });
      sent.korisnici.push(email);
    } catch (err) {
      console.error('[lansiranje] SEND_FAILED korisnik', email, err);
      failed.korisnici.push(email);
    }
    /* Resend dopušta 2 zahtjeva u sekundi. */
    await pause();
  }

  for (const signup of waitlistPending) {
    try {
      await sendLaunchWaitlist({ email: signup.email, unsubscribeToken: signup.token });
      sent.lista.push(signup.email);
    } catch (err) {
      console.error('[lansiranje] SEND_FAILED lista', signup.email, err);
      failed.lista.push(signup.email);
    }
    await pause();
  }

  return NextResponse.json({ sent, failed });
}
