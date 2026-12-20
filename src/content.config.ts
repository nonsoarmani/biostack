import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const product = z
  .object({
    name: z.string(),
    brand: z.string(),
    form: z.string(), // e.g. "Capsule", "Liposomal", "Sublingual powder"
    price: z.number().positive(), // USD, one-time purchase
    servings: z.number().positive(), // servings per container
    activeMgPerServing: z.number().positive(), // mg of the ACTIVE ingredient
    coaStatus: z.enum(['verified', 'partial', 'not-checked']).default('not-checked'),
    coaUrl: z.url().optional(),
    coaDate: z.coerce.date().optional(),
    lot: z.string().optional(),
    lab: z.string().optional(),
    purity: z.string().optional(),
    affiliateKey: z.string().optional(),
  })
  // Safety net: the site refuses to build a "verified" badge without evidence.
  .refine((p) => p.coaStatus !== 'verified' || (p.coaUrl && p.coaDate && p.lot && p.lab), {
    message: 'coaStatus "verified" needs coaUrl, coaDate, lot and lab',
  });

const article = z.object({
  title: z.string(),
  description: z.string().max(170),
  pubDate: z.coerce.date(),
  updatedDate: z.coerce.date().optional(),
  pricesCheckedDate: z.coerce.date(),
  molecules: z.array(z.string()).min(1), // drives "Related Comparisons"
  draft: z.boolean().default(false),
  verdict: z.object({ topPick: z.string(), summary: z.string() }),
  rating: z.number().min(1).max(5).optional(), // YOUR editorial score (reviews only)
  products: z.array(product).min(1),
  faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
});

const make = (folder: string) =>
  defineCollection({
    loader: glob({ pattern: '**/*.{md,mdx}', base: `./src/content/${folder}` }),
    schema: article,
  });

export const collections = { reviews: make('reviews'), comparisons: make('comparisons') };
