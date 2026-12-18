import type { Metadata } from 'next';
import PravniClanak from '@/components/PravniClanak';
import { naslov, opis, clanakHtml } from '@/lib/pravno/pretplata';

export const metadata: Metadata = {
  title: `${naslov} · Tejla`,
  description: opis,
  alternates: { canonical: '/pretplata' },
};

export default function Stranica() {
  return <PravniClanak html={clanakHtml} />;
}
