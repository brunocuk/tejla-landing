import PravnoLayout from '@/components/PravnoLayout';

/*
 * Zajednička ljuska za Matejine konačne pravne tekstove (docs/javni-tekstovi-2026-12-16).
 * Sadržaj dolazi kao gotov, statičan HTML iz src/lib/pravno/* (naš vlastiti sadržaj,
 * ne korisnički unos), pa je dangerouslySetInnerHTML ovdje siguran i čuva tekst 1:1.
 */
export default function PravniClanak({ html }: { html: string }) {
  return (
    <PravnoLayout>
      <article className="clanak" dangerouslySetInnerHTML={{ __html: html }} />
    </PravnoLayout>
  );
}
