import type { Metadata } from 'next';
import PravniClanak from '@/components/PravniClanak';
import { naslov, opis, clanakHtml } from '@/lib/pravno/privatnost';

export const metadata: Metadata = {
  title: `${naslov} · Tejla`,
  description: opis,
  alternates: { canonical: '/privatnost' },
};

export default function Stranica() {
  return <PravniClanak html={clanakHtml} />;
}
