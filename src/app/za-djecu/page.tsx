import type { Metadata } from 'next';
import PravniClanak from '@/components/PravniClanak';
import { naslov, opis, clanakHtml } from '@/lib/pravno/za-djecu';

export const metadata: Metadata = {
  title: `${naslov} · Tejla`,
  description: opis,
  alternates: { canonical: '/za-djecu' },
};

export default function Stranica() {
  return <PravniClanak html={clanakHtml} />;
}
