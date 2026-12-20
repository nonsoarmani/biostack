// Draws a 1200×630 social sharing image for every article at build time.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { getArticles } from '../../lib/content';

const font = (weight: number) => ({
  name: 'Inter',
  weight: weight as 400 | 700,
  data: fs.readFileSync(path.resolve(`node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff`)),
});

export async function getStaticPaths() {
  const articles = await getArticles();
  return [
    { params: { card: 'default' }, props: { title: 'Longevity supplements, compared by cost per gram', tag: 'LAB CERTIFICATES + REAL PRICES' } },
    ...articles.map((a) => ({
      params: { card: `${a.collection}-${a.id}` },
      props: { title: a.data.title, tag: a.data.molecules.join(' · ').toUpperCase() },
    })),
  ];
}

const el = (style: object, children: unknown) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export async function GET({ props }: { props: { title: string; tag: string } }) {
  const tree = el(
    { width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#0f172a', color: '#ffffff' },
    [
      el({ fontSize: 28, color: '#6ee7b7', fontWeight: 700 }, props.tag),
      el({ fontSize: 64, fontWeight: 700, lineHeight: 1.15 }, props.title),
      el({ fontSize: 34 }, 'BioStackCompare.com'),
    ],
  );
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: [font(400), font(700)] });
  const png = new Resvg(svg).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
