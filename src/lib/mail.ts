import nodemailer from 'nodemailer';
import { tejlaConfig } from './config';

/*
 * Slanje mailova: Resend (RESEND_API_KEY) ima prednost, inače GoDaddy SMTP
 * (MAIL_* varijable). Ako nijedno nije postavljeno, slanje se preskače:
 * prijava je ionako već spremljena, mail je sekundaran.
 */

export function mailConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY ||
      (process.env.MAIL_HOST && process.env.MAIL_USERNAME && process.env.MAIL_PASSWORD)
  );
}

function transport() {
  const port = Number(process.env.MAIL_PORT ?? 465);
  return nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port,
    secure: (process.env.MAIL_ENCRYPTION ?? 'ssl') === 'ssl',
    auth: {
      user: process.env.MAIL_USERNAME,
      pass: process.env.MAIL_PASSWORD,
    },
  });
}

function from() {
  const address = process.env.MAIL_FROM_ADDRESS ?? process.env.MAIL_USERNAME ?? 'tejla@tejla.app';
  const name = process.env.MAIL_FROM_NAME ?? tejlaConfig.brand;
  return { address, name };
}

interface Mail {
  to: string;
  subject: string;
  html: string;
  text?: string;
  headers?: Record<string, string>;
  replyTo?: string;
}

async function deliver(mail: Mail): Promise<void> {
  const sender = from();

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${sender.name} <${sender.address}>`,
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: mail.headers,
        reply_to: mail.replyTo,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    return;
  }

  await transport().sendMail({
    from: sender,
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    headers: mail.headers,
    replyTo: mail.replyTo,
  });
}

export interface SignupRecord {
  email: string;
  token: string;
  ip: string | null;
  referrer: string | null;
  created_at: string;
}

/* ---------------------------------------------------------------------------
 * Zajednička ljuska mailova s CTA gumbom (pozivnica i podsjetnik): brand
 * kartica s logotipom, gumb, tekstualni fallback link, potpis "Tim Tejla",
 * unsubscribe footer. Sadržaj dolazi kao gotovi HTML blokovi.
 * ------------------------------------------------------------------------- */

function paragraph(line: string): string {
  return `<p style="margin:0 0 18px 0; font-family:Helvetica,Arial,sans-serif; font-size:16px; line-height:1.65; color:#3A3A40;">${line}</p>`;
}

function bulletList(items: string[]): string {
  const li = items
    .map((item) => `<li style="margin:0 0 10px 0;">${item}</li>`)
    .join('\n                            ');
  return `<ul style="margin:0 0 18px 0; padding-left:22px; font-family:Helvetica,Arial,sans-serif; font-size:16px; line-height:1.65; color:#3A3A40;">
                            ${li}
                        </ul>`;
}

function ctaEmailHtml(input: {
  beforeHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  afterHtml: string;
  unsubscribeUrl: string;
  /** Zamjena za potpis "Tim Tejla" (npr. "Mateja iz Tejle" u lansirnim mailovima). */
  signatureName?: string;
  /** Zamjena za waitlist unsubscribe footer (mail postojećim korisnicima nije s liste). */
  footerHtml?: string;
}): string {
  const year = new Date().getFullYear();
  const signatureName = input.signatureName ?? 'Tim Tejla';
  const footerHtml =
    input.footerHtml ??
    `Ovaj mail stiže ti jer je s tvoje e-mail adrese poslana prijava za rani pristup na
                            <a href="${tejlaConfig.url}" style="color:#8D6B78; text-decoration:none;">tejla.app</a>.
                            Ako se nisi prijavio/la ili više ne želiš primati obavijesti o ranom pristupu,
                            <a href="${input.unsubscribeUrl}" style="color:#8D6B78;">ukloni se s liste</a>.`;
  return `<!DOCTYPE html>
<html lang="hr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Tejla</title>
</head>
<body style="margin:0; padding:0; background:#F6F1EC;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F1EC; padding:48px 16px;">
    <tr>
        <td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                   style="max-width:520px; background:#FFFDFA; border:1px solid #E7E1D8; border-radius:20px;">
                <tr>
                    <td style="padding:44px 40px 8px 40px;" align="center">
                        <span style="font-family:Georgia,'Times New Roman',serif; font-size:44px; color:#1F1F23; line-height:1;">t</span><span style="font-family:Georgia,serif; font-size:26px; color:#8D6B78;">&#9679;</span>
                    </td>
                </tr>
                <tr>
                    <td style="padding:32px 40px 0 40px;">
                        ${input.beforeHtml}
                        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 24px 0;">
                            <tr>
                                <td style="border-radius:999px; background:#8D6B78;">
                                    <a href="${input.ctaUrl}"
                                       style="display:inline-block; padding:14px 36px; font-family:Helvetica,Arial,sans-serif; font-size:16px; font-weight:bold; color:#F6F1EC; text-decoration:none; border-radius:999px;">
                                        ${input.ctaLabel}
                                    </a>
                                </td>
                            </tr>
                        </table>
                        <p style="margin:0 0 24px 0; font-family:Helvetica,Arial,sans-serif; font-size:13px; line-height:1.6; color:#8A8A90;">
                            Ako gumb ne radi, otvori ovu poveznicu:<br>
                            <a href="${input.ctaUrl}" style="color:#8D6B78; word-break:break-all;">${input.ctaUrl}</a>
                        </p>
                        ${input.afterHtml}
                        <p style="margin:0 0 18px 0; font-family:Georgia,'Times New Roman',serif; font-size:17px; line-height:1.65; color:#8D6B78;">
                            Tejla pamti. Ti živiš.
                        </p>
                        <p style="margin:0 0 4px 0; font-family:Helvetica,Arial,sans-serif; font-size:16px; line-height:1.65; color:#3A3A40;">
                            ${signatureName}
                        </p>
                        <p style="margin:0; font-family:Helvetica,Arial,sans-serif; font-size:14px; line-height:1.65;">
                            <a href="${tejlaConfig.url}" style="color:#8D6B78; text-decoration:none;">www.tejla.app</a>
                        </p>
                    </td>
                </tr>
                <tr>
                    <td style="padding:32px 40px 0 40px;">
                        <div style="height:1px; background:#E7E1D8; line-height:1px; font-size:0;">&nbsp;</div>
                    </td>
                </tr>
                <tr>
                    <td style="padding:24px 40px 40px 40px;">
                        <p style="margin:0; font-family:Helvetica,Arial,sans-serif; font-size:13px; line-height:1.6; color:#8A8A90;">
                            ${footerHtml}
                        </p>
                    </td>
                </tr>
            </table>
            <p style="margin:22px 0 0 0; font-family:Helvetica,Arial,sans-serif; font-size:12px; color:#A9A39B;">
                &copy; ${year} Tejla
            </p>
        </td>
    </tr>
</table>
</body>
</html>`;
}

/* Zajednički rep tekstualne verzije: potpis + unsubscribe. */
function ctaEmailTextTail(unsubscribeUrl: string): string[] {
  return [
    '',
    'Tejla pamti. Ti živiš.',
    '',
    'Tim Tejla',
    tejlaConfig.url,
    '',
    'Ovaj mail stiže ti jer je s tvoje e-mail adrese poslana prijava za rani pristup na tejla.app.',
    `Ako se nisi prijavio/la ili više ne želiš primati obavijesti o ranom pristupu, ukloni se s liste: ${unsubscribeUrl}`,
  ];
}

/* ---------------------------------------------------------------------------
 * Pozivnica za ulazak u aplikaciju: od 30.11.2026. JEDINI mail nakon prijave
 * na listu (zamijenila je potvrdni mail + pozivnicu nakon 24 h). Šalje se
 * odmah uz prijavu (/prijava), a satni /api/pozivnice krug je sigurnosna
 * mreža ako slanje padne. Tekst: Matejina kopija, doslovno (30.11.2026.).
 * ------------------------------------------------------------------------- */

export const INVITE_SUBJECT = 'Tejla te čeka. Možeš krenuti!';

const INVITE_CTA_LABEL = 'Započni s Tejlom';

const INVITE_LINES_BEFORE_CTA = [
  'Dobro došla/došao u Tejlu!',
  'Od danas više ne moraš sve držati u glavi.',
  'Tvoj rani pristup Tejli je spreman i možeš odmah krenuti s korištenjem.',
];

const INVITE_BULLETS_INTRO = 'Za početak isprobaj nešto iz svoje svakodnevice:';

const INVITE_BULLETS = [
  'Ubaci poruku iz WhatsAppa, fotografiju ili školsku obavijest. Tejla će izdvojiti važne datume i zadatke.',
  'Napiši što želiš da Tejla zapamti i kada da te podsjeti.',
  'Poveži članove svoje obitelji kako biste lakše dijelili zadatke i dogovore.',
];

const INVITE_LINES_AFTER_BULLETS = [
  'Tejla je nastala iz stvarne potrebe da nam svakodnevica bude jednostavnija, a glava malo rasterećenija.',
  'Budući da si među prvim korisnicima, tvoje nam je iskustvo posebno važno. Ako imaš pitanje, prijedlog ili povratnu informaciju, javi nam se.',
  'Hvala ti što si dio Tejline priče od samog početka.',
];

function inviteText(inviteUrl: string, unsubscribeUrl: string): string {
  return [
    ...INVITE_LINES_BEFORE_CTA,
    `${INVITE_CTA_LABEL}: ${inviteUrl}`,
    INVITE_BULLETS_INTRO,
    INVITE_BULLETS.map((item) => `* ${item}`).join('\n'),
    ...INVITE_LINES_AFTER_BULLETS,
    ...ctaEmailTextTail(unsubscribeUrl),
  ].join('\n\n');
}

function inviteHtml(inviteUrl: string, unsubscribeUrl: string): string {
  return ctaEmailHtml({
    beforeHtml: INVITE_LINES_BEFORE_CTA.map(paragraph).join('\n                        '),
    ctaLabel: INVITE_CTA_LABEL,
    ctaUrl: inviteUrl,
    afterHtml: [
      paragraph(INVITE_BULLETS_INTRO),
      bulletList(INVITE_BULLETS),
      ...INVITE_LINES_AFTER_BULLETS.map(paragraph),
    ].join('\n                        '),
    unsubscribeUrl,
  });
}

/** Pozivnica s osobnim beta linkom; unsubscribe ide kroz postojeću /odjava rutu. */
export async function sendInvite(input: {
  email: string;
  inviteUrl: string;
  unsubscribeToken: string;
}): Promise<void> {
  const unsubscribeUrl = `${tejlaConfig.url}/odjava/${input.unsubscribeToken}`;
  await deliver({
    to: input.email,
    subject: INVITE_SUBJECT,
    html: inviteHtml(input.inviteUrl, unsubscribeUrl),
    text: inviteText(input.inviteUrl, unsubscribeUrl),
    headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
  });
}

/* ---------------------------------------------------------------------------
 * Podsjetnik za dovršetak registracije: jednokratno, ručno (/api/podsjetnik),
 * onima koji su pozivnicu dobili, a račun još nisu napravili.
 * Tekst: Matejina kopija, doslovno (30.11.2026.).
 * ------------------------------------------------------------------------- */

export const REMINDER_SUBJECT = 'Tvoja Tejla te čeka!';

const REMINDER_CTA_LABEL = 'Dovrši registraciju';

const REMINDER_LINES_BEFORE_CTA = [
  'Bok!',
  'Vidimo da si se prijavila za rani pristup Tejli, ali još nisi dovršila registraciju korisničkog računa.',
  'Možda ti je prethodna pozivnica promaknula ili jednostavno nisi stigla, pa ti ponovno šaljemo poveznicu putem koje možeš dovršiti registraciju i odmah početi koristiti Tejlu.',
];

const REMINDER_LINES_AFTER_CTA = [
  'Podsjećamo te da je korištenje Tejle tijekom ranog pristupa potpuno besplatno.',
  'Isprobaj kako Tejla iz poruka, fotografija i dokumenata izdvaja važne datume i zadatke, podsjeća te na obveze i olakšava svakodnevne obiteljske dogovore.',
  'Više ne moraš sve držati u glavi.',
  'Ako imaš poteškoća s registracijom ili bilo kakvo pitanje, odgovori na ovaj mail. Rado ćemo ti pomoći.',
  'Tvoja Tejla te čeka!',
];

function reminderText(inviteUrl: string, unsubscribeUrl: string): string {
  return [
    ...REMINDER_LINES_BEFORE_CTA,
    `${REMINDER_CTA_LABEL}: ${inviteUrl}`,
    ...REMINDER_LINES_AFTER_CTA,
    ...ctaEmailTextTail(unsubscribeUrl),
  ].join('\n\n');
}

function reminderHtml(inviteUrl: string, unsubscribeUrl: string): string {
  return ctaEmailHtml({
    beforeHtml: REMINDER_LINES_BEFORE_CTA.map(paragraph).join('\n                        '),
    ctaLabel: REMINDER_CTA_LABEL,
    ctaUrl: inviteUrl,
    afterHtml: REMINDER_LINES_AFTER_CTA.map(paragraph).join('\n                        '),
    unsubscribeUrl,
  });
}

/** Podsjetnik s beta linkom za dovršetak registracije. */
export async function sendReminder(input: {
  email: string;
  inviteUrl: string;
  unsubscribeToken: string;
}): Promise<void> {
  const unsubscribeUrl = `${tejlaConfig.url}/odjava/${input.unsubscribeToken}`;
  await deliver({
    to: input.email,
    subject: REMINDER_SUBJECT,
    html: reminderHtml(input.inviteUrl, unsubscribeUrl),
    text: reminderText(input.inviteUrl, unsubscribeUrl),
    headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
  });
}

/* ---------------------------------------------------------------------------
 * "Da ti Tejla uvijek bude pri ruci" (jednokratan): podsjetnik o
 * dodavanju na početni zaslon za one koji su pozivnicu dobili PRIJE nego što
 * je isti savjet ušao u tekst pozivnice (v. /api/pri-ruci). Budući pozvani
 * ga ne dobivaju, njima je savjet već u pozivnici.
 * Tekst: Matejina kopija, doslovno (5.11.2026.).
 * ------------------------------------------------------------------------- */

export const PRI_RUCI_SUBJECT = 'Da ti Tejla uvijek bude pri ruci';

const PRI_RUCI_LINES_BEFORE_CTA = [
  'Bok!',
  'Samo jedna mala stvar da ti Tejla uvijek bude pri ruci. :)',
  'Naša je preporuka da Tejlu dodaš na početni zaslon mobitela, baš kao i ostale aplikacije. Tako će ti uvijek biti nadohvat ruke, bez traženja poveznice po mailovima.',
  'Ako Tejla još nije na tvom početnom zaslonu, nema problema! Možeš je otvoriti kad god poželiš putem ove poveznice:',
];

const PRI_RUCI_LINES_AFTER_CTA = [
  'Za prijavu su ti potrebni samo e-mail adresa i lozinka koje koristiš za Tejlu.',
  'Samo pripazi na jednu stvar: pozivnica iz prethodnog maila služi za prvu registraciju. Nakon toga Tejli uvijek pristupaš putem poveznice iz ovog maila ili izravno s početnog zaslona mobitela.',
  'Ako još nemaš račun, otvori prethodni mail s pozivnicom i tamo možeš započeti registraciju.',
  'A ako bilo gdje zapne, slobodno odgovori na ovaj mail. Tu smo. 🤍',
  'Hvala ti što si među prvima u isprobavanju Tejle!',
];

function priRuciText(unsubscribeUrl: string): string {
  return [
    ...PRI_RUCI_LINES_BEFORE_CTA,
    `Otvori Tejlu: ${tejlaConfig.appUrl}`,
    ...PRI_RUCI_LINES_AFTER_CTA,
    '',
    'Tejla pamti. Ti živiš.',
    '',
    'tejla.',
    '',
    'Ovaj mail stiže ti jer je s tvoje e-mail adrese poslana prijava za rani pristup na tejla.app.',
    `Ako se nisi prijavio/la ili više ne želiš primati obavijesti o ranom pristupu, ukloni se s liste: ${unsubscribeUrl}`,
  ].join('\n\n');
}

function priRuciHtml(unsubscribeUrl: string): string {
  const year = new Date().getFullYear();
  const before = PRI_RUCI_LINES_BEFORE_CTA.map(paragraph).join('\n                        ');
  const after = PRI_RUCI_LINES_AFTER_CTA.map(paragraph).join('\n                        ');
  return `<!DOCTYPE html>
<html lang="hr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Tejla</title>
</head>
<body style="margin:0; padding:0; background:#F6F1EC;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F1EC; padding:48px 16px;">
    <tr>
        <td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                   style="max-width:520px; background:#FFFDFA; border:1px solid #E7E1D8; border-radius:20px;">
                <tr>
                    <td style="padding:44px 40px 8px 40px;" align="center">
                        <span style="font-family:Georgia,'Times New Roman',serif; font-size:44px; color:#1F1F23; line-height:1;">t</span><span style="font-family:Georgia,serif; font-size:26px; color:#8D6B78;">&#9679;</span>
                    </td>
                </tr>
                <tr>
                    <td style="padding:32px 40px 0 40px;">
                        ${before}
                        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 24px 0;">
                            <tr>
                                <td style="border-radius:999px; background:#8D6B78;">
                                    <a href="${tejlaConfig.appUrl}"
                                       style="display:inline-block; padding:14px 36px; font-family:Helvetica,Arial,sans-serif; font-size:16px; font-weight:bold; color:#F6F1EC; text-decoration:none; border-radius:999px;">
                                        Otvori Tejlu
                                    </a>
                                </td>
                            </tr>
                        </table>
                        <p style="margin:0 0 24px 0; font-family:Helvetica,Arial,sans-serif; font-size:13px; line-height:1.6; color:#8A8A90;">
                            Ako gumb ne radi, otvori ovu poveznicu:<br>
                            <a href="${tejlaConfig.appUrl}" style="color:#8D6B78; word-break:break-all;">${tejlaConfig.appUrl}</a>
                        </p>
                        ${after}
                        <p style="margin:0 0 18px 0; font-family:Georgia,'Times New Roman',serif; font-size:17px; line-height:1.65; color:#8D6B78;">
                            Tejla pamti. Ti živiš.
                        </p>
                        <p style="margin:0; font-family:Georgia,'Times New Roman',serif; font-size:22px; line-height:1; color:#1F1F23;">
                            tejla<span style="color:#8D6B78;">.</span>
                        </p>
                    </td>
                </tr>
                <tr>
                    <td style="padding:32px 40px 0 40px;">
                        <div style="height:1px; background:#E7E1D8; line-height:1px; font-size:0;">&nbsp;</div>
                    </td>
                </tr>
                <tr>
                    <td style="padding:24px 40px 40px 40px;">
                        <p style="margin:0; font-family:Helvetica,Arial,sans-serif; font-size:13px; line-height:1.6; color:#8A8A90;">
                            Ovaj mail stiže ti jer je s tvoje e-mail adrese poslana prijava za rani pristup na
                            <a href="${tejlaConfig.url}" style="color:#8D6B78; text-decoration:none;">tejla.app</a>.
                            Ako se nisi prijavio/la ili više ne želiš primati obavijesti o ranom pristupu,
                            <a href="${unsubscribeUrl}" style="color:#8D6B78;">ukloni se s liste</a>.
                        </p>
                    </td>
                </tr>
            </table>
            <p style="margin:22px 0 0 0; font-family:Helvetica,Arial,sans-serif; font-size:12px; color:#A9A39B;">
                &copy; ${year} Tejla
            </p>
        </td>
    </tr>
</table>
</body>
</html>`;
}

/** Jednokratni podsjetnik; unsubscribe kroz postojeću /odjava rutu. */
export async function sendPriRuci(input: {
  email: string;
  unsubscribeToken: string;
}): Promise<void> {
  const unsubscribeUrl = `${tejlaConfig.url}/odjava/${input.unsubscribeToken}`;
  await deliver({
    to: input.email,
    subject: PRI_RUCI_SUBJECT,
    html: priRuciHtml(unsubscribeUrl),
    text: priRuciText(unsubscribeUrl),
    headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
  });
}

/* ---------------------------------------------------------------------------
 * Lansirni mailovi (javno lansiranje 19.12.2026. u 9:00, /api/lansiranje):
 * br. 1 postojećim korisnicima (ujedno obavijest o početku 14-dnevne probe),
 * br. 2 osobama s liste ranog pristupa koje se još nisu registrirale.
 * Tekst: Matejina kopija, doslovno (konačni predlošci, 14.12.2026.).
 * Potpis je "Mateja iz Tejle", reply-to tejla@tejla.app (kopija poziva na
 * odgovor na mail).
 * ------------------------------------------------------------------------- */

const LAUNCH_REPLY_TO = 'tejla@tejla.app';
const LAUNCH_SIGNATURE_HTML = 'Lijep pozdrav,<br>Mateja iz Tejle';
const LAUNCH_SIGNATURE_TEXT = ['Lijep pozdrav,', 'Mateja iz Tejle'];

export const LAUNCH_EXISTING_SUBJECT = 'Tvojih 14 besplatnih dana u Tejli počinje danas';

const LAUNCH_EXISTING_BEFORE = [
  'Bok!',
  'Hvala ti što si uz Tejlu od ranog pristupa. Od danas ti počinje 14 besplatnih dana. Prijavi se kao i dosad. Sve što se već nalazi u tvom prostoru čeka te u aplikaciji.',
  'Za probu ti ne treba kartica. Ako želiš nastaviti koristiti Tejlu nakon probe, od 2. siječnja možeš odabrati pretplatu. Uz pretplatu ćeš moći i skupljati kredit za iduću naplatu kroz preporuke.',
];

const LAUNCH_EXISTING_AFTER = [
  'Ako igdje zapneš ili ti nešto nedostaje, odgovori na ovaj mail. Zanimaju me i sitnice koje ti olakšavaju dan i one koje bi mogle bolje funkcionirati.',
];

/* Postojeći korisnici nisu (nužno) s waitliste: footer bez odjave s liste,
   ovo je servisna obavijest o početku probe vezana uz korisnički račun. */
const LAUNCH_EXISTING_FOOTER_HTML = `Ovaj mail stiže ti jer imaš korisnički račun u aplikaciji
                            <a href="${tejlaConfig.url}" style="color:#8D6B78; text-decoration:none;">Tejla</a>
                            i odnosi se na početak probnog razdoblja tvog prostora.`;

const LAUNCH_EXISTING_FOOTER_TEXT =
  'Ovaj mail stiže ti jer imaš korisnički račun u aplikaciji Tejla i odnosi se na početak probnog razdoblja tvog prostora.';

/** Mail br. 1: postojećim korisnicima na dan lansiranja. */
export async function sendLaunchExisting(input: { email: string }): Promise<void> {
  await deliver({
    to: input.email,
    subject: LAUNCH_EXISTING_SUBJECT,
    replyTo: LAUNCH_REPLY_TO,
    html: ctaEmailHtml({
      beforeHtml: LAUNCH_EXISTING_BEFORE.map(paragraph).join('\n                        '),
      ctaLabel: 'Otvori Tejlu',
      ctaUrl: tejlaConfig.appUrl,
      afterHtml: LAUNCH_EXISTING_AFTER.map(paragraph).join('\n                        '),
      unsubscribeUrl: '',
      signatureName: LAUNCH_SIGNATURE_HTML,
      footerHtml: LAUNCH_EXISTING_FOOTER_HTML,
    }),
    text: [
      ...LAUNCH_EXISTING_BEFORE,
      `Otvori Tejlu: ${tejlaConfig.appUrl}`,
      ...LAUNCH_EXISTING_AFTER,
      '',
      'Tejla pamti. Ti živiš.',
      '',
      ...LAUNCH_SIGNATURE_TEXT,
      tejlaConfig.url,
      '',
      LAUNCH_EXISTING_FOOTER_TEXT,
    ].join('\n\n'),
  });
}

export const LAUNCH_WAITLIST_SUBJECT = 'Tvojih 14 besplatnih dana u Tejli još te čeka';

const LAUNCH_WAITLIST_BEFORE = [
  'Bok!',
  'Hvala ti na prijavi za rani pristup Tejli. Ako ti je promaknula prethodna poruka, možeš krenuti već danas.',
  'Otvori Tejlu, upiši svoju e-mail adresu i slijedi upute na ekranu. Kad pokreneš probu, imaš 14 dana besplatno, bez kartice.',
];

const LAUNCH_WAITLIST_AFTER = [
  'Ako zapneš već kod prijave, samo odgovori na ovaj mail. Rado ću pomoći.',
];

/** Mail br. 2: osobama s liste koje još nisu pokrenule Tejlu. */
export async function sendLaunchWaitlist(input: {
  email: string;
  unsubscribeToken: string;
}): Promise<void> {
  const unsubscribeUrl = `${tejlaConfig.url}/odjava/${input.unsubscribeToken}`;
  await deliver({
    to: input.email,
    subject: LAUNCH_WAITLIST_SUBJECT,
    replyTo: LAUNCH_REPLY_TO,
    headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
    html: ctaEmailHtml({
      beforeHtml: LAUNCH_WAITLIST_BEFORE.map(paragraph).join('\n                        '),
      ctaLabel: 'Isprobaj Tejlu',
      ctaUrl: tejlaConfig.appUrl,
      afterHtml: LAUNCH_WAITLIST_AFTER.map(paragraph).join('\n                        '),
      unsubscribeUrl,
      signatureName: LAUNCH_SIGNATURE_HTML,
    }),
    text: [
      ...LAUNCH_WAITLIST_BEFORE,
      `Isprobaj Tejlu: ${tejlaConfig.appUrl}`,
      ...LAUNCH_WAITLIST_AFTER,
      '',
      'Tejla pamti. Ti živiš.',
      '',
      ...LAUNCH_SIGNATURE_TEXT,
      tejlaConfig.url,
      '',
      'Ovaj mail stiže ti jer je s tvoje e-mail adrese poslana prijava za rani pristup na tejla.app.',
      `Ako se nisi prijavio/la ili više ne želiš primati obavijesti o ranom pristupu, ukloni se s liste: ${unsubscribeUrl}`,
    ].join('\n\n'),
  });
}

/* Port emails/waitlist-notification.blade.php */
function notificationHtml(signup: SignupRecord, total: number): string {
  const created = new Date(signup.created_at).toLocaleString('hr-HR', {
    timeZone: 'Europe/Zagreb',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `<!DOCTYPE html>
<html lang="hr">
<head><meta charset="utf-8"><title>Nova prijava</title></head>
<body style="font-family:Helvetica,Arial,sans-serif; background:#F6F1EC; padding:32px; color:#1F1F23;">
    <h2 style="margin:0 0 16px 0; font-size:18px;">Nova prijava na listu čekanja</h2>
    <table cellpadding="6" cellspacing="0" style="font-size:14px; background:#fff; border:1px solid #E7E1D8; border-radius:12px;">
        <tr><td style="color:#8A8A90;">E-mail</td><td><strong>${signup.email}</strong></td></tr>
        <tr><td style="color:#8A8A90;">Vrijeme</td><td>${created}</td></tr>
        <tr><td style="color:#8A8A90;">Izvor</td><td>${signup.referrer || 'izravno'}</td></tr>
        <tr><td style="color:#8A8A90;">IP</td><td>${signup.ip || 'nepoznat'}</td></tr>
    </table>
    <p style="font-size:13px; color:#8A8A90;">Ukupno na listi: ${total}</p>
</body>
</html>`;
}

export async function sendNotification(signup: SignupRecord, total: number): Promise<void> {
  if (!tejlaConfig.adminEmail) return;
  await deliver({
    to: tejlaConfig.adminEmail,
    subject: `Nova prijava na Tejlu: ${signup.email}`,
    html: notificationHtml(signup, total),
  });
}
