import type { Metadata } from 'next';
import PravniClanak from '@/components/PravniClanak';
import { naslov, opis, clanakHtml } from '@/lib/pravno/pohrana';

export const metadata: Metadata = {
  title: `${naslov} · Tejla`,
  description: opis,
  alternates: { canonical: '/pohrana' },
};

export default function Stranica() {
  return <PravniClanak html={clanakHtml} />;
}
