import type { Metadata } from 'next';
import PravniClanak from '@/components/PravniClanak';
import { naslov, opis, clanakHtml } from '@/lib/pravno/pisani-prigovor';

export const metadata: Metadata = {
  title: `${naslov} · Tejla`,
  description: opis,
  alternates: { canonical: '/pisani-prigovor' },
};

export default function Stranica() {
  return <PravniClanak html={clanakHtml} />;
}
