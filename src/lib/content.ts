import { getCollection, type CollectionEntry } from 'astro:content';
import { AFFILIATE_LINKS } from '../config';

export type Article = CollectionEntry<'reviews'> | CollectionEntry<'comparisons'>;
export type Product = Article['data']['products'][number];

export async function getArticles(): Promise<Article[]> {
  const all = [...(await getCollection('reviews')), ...(await getCollection('comparisons'))];
  return all
    .filter((a) => !a.data.draft)
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const isSample = (a: Article) => a.id.startsWith('sample-');
export const pathOf = (a: Article) => `/${a.collection}/${a.id}/`;

export const gramsPerContainer = (p: Product) => (p.servings * p.activeMgPerServing) / 1000;
export const costPerGram = (p: Product) => p.price / gramsPerContainer(p);

export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const date = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export const affiliateUrl = (key?: string) => (key ? AFFILIATE_LINKS[key] || '' : '');

export function topPickOf(a: Article): Product {
  const pick = a.data.products.find((p) => p.name === a.data.verdict.topPick);
  if (!pick) throw new Error(`${a.id}: verdict.topPick must exactly match a product name`);
  return pick;
}

export function related(current: Article, all: Article[], limit = 3): Article[] {
  const tags = new Set(current.data.molecules);
  return all
    .filter((a) => a.id !== current.id || a.collection !== current.collection)
    .filter((a) => isSample(a) === isSample(current))
    .map((a) => ({ a, score: a.data.molecules.filter((m) => tags.has(m)).length }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((x) => x.a);
}
