import { SITE } from '../config';
import { isSample, pathOf, topPickOf, type Article, type Product } from './content';

const abs = (path: string) => new URL(path, SITE.url).href;

const productNode = (p: Product, url: string) => ({
  '@type': 'Product',
  name: p.name,
  brand: { '@type': 'Brand', name: p.brand },
  image: abs('/og/default.png'), // replace with a real product photo when you have permission to use one
  offers: { '@type': 'Offer', price: p.price.toFixed(2), priceCurrency: 'USD', url },
});

export function articleSchema(a: Article): object[] {
  const url = abs(pathOf(a));
  const section = a.collection === 'reviews' ? 'Reviews' : 'Comparisons';
  const out: object[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: section, item: abs(`/${a.collection}/`) },
        { '@type': 'ListItem', position: 3, name: a.data.title, item: url },
      ],
    },
  ];
  if (a.data.faqs.length) {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: a.data.faqs.map((f) => ({
        '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }
  // Never publish product or rating data for the fictional demo pages.
  if (isSample(a)) return out;

  if (a.collection === 'reviews') {
    out.push({
      '@context': 'https://schema.org',
      ...productNode(topPickOf(a), url),
      description: a.data.description,
      ...(a.data.rating && {
        review: {
          '@type': 'Review',
          author: { '@type': 'Organization', name: SITE.name, url: SITE.url },
          datePublished: a.data.pubDate.toISOString().slice(0, 10),
          reviewRating: { '@type': 'Rating', ratingValue: a.data.rating, bestRating: 5, worstRating: 1 },
        },
      }),
    });
  } else {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: a.data.products.map((p, i) => ({
        '@type': 'ListItem', position: i + 1, item: productNode(p, url),
      })),
    });
  }
  return out;
}
