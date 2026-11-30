import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';

/*
 * Vanjski nadzornik aplikacije (Faza 2, S7): Vercel cron na OVOM projektu
 * (vercel.json, jednom dnevno) prosljeđuje poziv watchdogu na app.tejla.app
 * s digest=true. Poanta: aplikacijski cronovi žive u Supabase pg_cronu, pa
 * njihovu smrt mora primijetiti netko IZVAN te infrastrukture.
 *
 * Auth: Vercel cron automatski šalje "Authorization: Bearer <CRON_SECRET>"
 * kad projekt ima CRON_SECRET env (naš već postoji za /api/pozivnice).
 * APP_CRON_SECRET je tajna watchdoga na strani aplikacije.
 */

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function authorized(request: NextRequest, secret: string): boolean {
  const header = request.headers.get('authorization') ?? '';
  const given = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const appSecret = process.env.APP_CRON_SECRET;
  if (!secret || !appSecret) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const url = process.env.APP_WATCHDOG_URL ?? 'https://app.tejla.app/api/public/hooks/watchdog';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cron-secret': appSecret },
      body: JSON.stringify({ digest: true }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('[nadzor] WATCHDOG_HTTP', res.status);
      return NextResponse.json({ forwarded: false, status: res.status }, { status: 502 });
    }
    return NextResponse.json({ forwarded: true, result: body });
  } catch (err) {
    /* App uopce ne odgovara: to je samo po sebi nalaz vrijedan maila, ali
       mail salje app... pa barem glasno u Vercel log ovog projekta. */
    console.error('[nadzor] WATCHDOG_UNREACHABLE', (err as Error).message);
    return NextResponse.json({ forwarded: false, error: 'unreachable' }, { status: 502 });
  }
}
