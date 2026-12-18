import type { MetadataRoute } from 'next';
import { tejlaConfig } from '@/lib/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const pravno = [
    'privatnost',
    'pohrana',
    'uvjeti',
    'pretplata',
    'za-djecu',
    'pisani-prigovor',
    'raskid',
  ].map((path) => ({
    url: `${tejlaConfig.url}/${path}`,
    changeFrequency: 'monthly' as const,
    priority: 0.3,
  }));

  return [
    { url: `${tejlaConfig.url}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${tejlaConfig.url}/cesta-pitanja`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${tejlaConfig.url}/kontakt`, changeFrequency: 'monthly', priority: 0.4 },
    ...pravno,
  ];
}
