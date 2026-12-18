import type { Metadata } from 'next';
import PravnoLayout from '@/components/PravnoLayout';
import { tejlaConfig } from '@/lib/config';

/*
 * Matejin tekst "Tejla Česta pitanja" (16.12.2026., kopija doslovno);
 * izvor: docs/javni-tekstovi-2026-12-16/Tejla_Cesta_pitanja.pdf u projektnom folderu.
 */

export const metadata: Metadata = {
  title: 'Česta pitanja · Tejla',
  description:
    'Što Tejla može preuzeti iz tvoje glave, kako je koristi obitelj i što trebaš znati prije probe od 14 dana.',
  alternates: { canonical: '/cesta-pitanja' },
};

type Pitanje = { q: string; a: string };

const SEKCIJE: { naslov: string; pitanja: Pitanje[] }[] = [
  {
    naslov: 'Što Tejla može preuzeti iz tvoje glave?',
    pitanja: [
      {
        q: 'Moram li prepisivati poruku iz roditeljske grupe?',
        a: 'Dovoljan je screenshot dijela razgovora u kojem su važne informacije. Ako u poruci piše da je trening u petak, a dolazak treba potvrditi do četvrtka, Tejla može predložiti i termin treninga i zadatak za potvrdu. Prije spremanja pregledaš što je izdvojila.',
      },
      {
        q: 'Mogu li joj samo izgovoriti što trebam zapamtiti?',
        a: 'Da. Reci, primjerice, „U petak ponesi kolače u školu, a u četvrtak me podsjeti da ih kupim.” Tejla iz glasovnog unosa predloži što trebaš napraviti i kada.',
      },
      {
        q: 'Moram li svaki tjedan iznova upisivati isti trening?',
        a: 'Možeš reći „Glazbena je utorkom i četvrtkom u 19 sati” i pregledati prijedlog ponavljanja prije spremanja.',
      },
      {
        q: 'Što ako u jednoj poruci piše pet različitih stvari?',
        a: 'Možeš ih ubaciti odjednom. Tejla iz iste poruke može izdvojiti više obveza. Ti odabereš što želiš spremiti.',
      },
      {
        q: 'Što ako trebam kupiti poklon, ali još ne znam kad ću stići?',
        a: 'Spremi to kao zadatak. Može ostati na popisu dok ga ne označiš riješenim. Kad znaš točan termin, primjerice kada trebaš biti na rođendanu, spremi ga kao događaj.',
      },
    ],
  },
  {
    naslov: 'Kako to izgleda kad Tejlu koristi obitelj?',
    pitanja: [
      {
        q: 'Mogu li u ponedjeljak voziti ja, a u srijedu netko drugi?',
        a: 'Da. Obveze možeš dodijeliti različitim članovima obitelji. Tako se u zajedničkom rasporedu vidi tko je zadužen za koji termin.',
      },
      {
        q: 'Mora li dijete imati svoj račun da mu mogu dodati obveze?',
        a: 'Možeš voditi djetetove treninge, priredbe i ostale obveze u obiteljskom prostoru i dok dijete nema vlastiti račun.',
      },
      {
        q: 'Tko u obitelji vidi što unesem?',
        a: 'Odrasli članovi vide obveze u zajedničkom obiteljskom prostoru. Djeca vide obveze prema postavkama pristupa. Tejlu možeš koristiti i samo za sebe, bez pozivanja drugih.',
      },
      {
        q: 'Mogu li koristiti Tejlu na iPhoneu bez instalacije iz App Storea?',
        a: 'Da. Otvoriš je u pregledniku i možeš je dodati na početni zaslon. Ako želiš primati Tejline obavijesti na iPhoneu, dodaj je na početni zaslon i uključi obavijesti.',
      },
    ],
  },
  {
    naslov: 'Prije nego što isprobaš Tejlu',
    pitanja: [
      {
        q: 'Hoće li mi se nakon 14 dana nešto automatski naplatiti?',
        a: 'Ne. Za probu ne trebaš upisati karticu. Nakon 14 dana možeš odlučiti želiš li uzeti pretplatu.',
      },
      {
        q: 'Što bude s mojim obvezama ako nakon probe ne uzmem pretplatu?',
        a: 'Još 30 dana možeš pregledavati postojeće obveze i preuzeti svoje podatke. Za nove unose potrebna je pretplata.',
      },
      {
        q: 'Kako preporukom mogu platiti manje?',
        a: 'Nakon isteka probe i prve uspješne naplate dobivaš osobnu poveznicu za preporuke. Kad netko preko nje otvori račun i ostvari 30 dana plaćenog korištenja, dobivaš 1 € kredita koji automatski umanjuje sljedeću naplatu.',
      },
    ],
  },
];

export default function CestaPitanja() {
  /* Do javnog otvaranja (waitlist mod) CTA vodi na landing s formom za rani
     pristup; nakon prelaska u 'app' mod ravno na aplikaciju. */
  const ctaHref = tejlaConfig.ctaMode === 'app' ? tejlaConfig.appUrl : '/';

  return (
    <PravnoLayout>
      <p className="kicker">Pomoć</p>
      <h1>Česta pitanja</h1>

      {SEKCIJE.map((sekcija) => (
        <section key={sekcija.naslov}>
          <h2>{sekcija.naslov}</h2>
          {sekcija.pitanja.map((p) => (
            <div key={p.q}>
              <h3>{p.q}</h3>
              <p>{p.a}</p>
            </div>
          ))}
        </section>
      ))}

      <h2>Isprobaj Tejlu 14 dana</h2>
      <p>
        <a href={ctaHref}>Isprobaj Tejlu 14 dana</a>
      </p>
      <p>
        Imaš još neko pitanje? Piši nam na{' '}
        <a href="mailto:tejla@tejla.app">tejla@tejla.app</a>.
      </p>
    </PravnoLayout>
  );
}
