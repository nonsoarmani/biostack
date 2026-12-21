// Offline article checker. Run with: npm run check
// It also runs automatically before every build, so an article with a serious
// problem cannot be published by accident.
import fs from 'node:fs';
import path from 'node:path';
import { loadArticles, costPerGram, dateStr, makeReporter, readerStrings, ROOT } from './lib.mjs';

const STRICT = process.argv.includes('--strict'); // used by the build: only print when something is wrong
const R = makeReporter();
const articles = loadArticles();
const today = new Date().toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

const BANNED = [
  'ultimate guide', 'game-changer', 'game changer', 'revolutionary', 'unlock', 'supercharge',
  "in today's fast-paced world", 'look no further', "it's important to note", 'it is important to note', 'in conclusion',
];
const NOT_OURS = [
  /\bwe (have )?(lab[- ])?tested\b/i, /\bwe (have )?(bought|purchased|ordered|tried)\b/i,
  /\bour (own )?(lab|laboratory|lab tests?|testing)\b/i, /\bin our (lab|testing)\b/i, /\bwe found in the bottle\b/i,
];
const CLAIMS = [
  /\bclinically[\s-]proven\b/i, /\bproven to\b/i, /\bcures?\b/i, /\banti-?ag(e)?ing\b/i,
  /\breverses?\s+(ageing|aging)\b/i,
  /\b(boosts?|supercharges?|enhances?|improves?|increases?)\s+(your\s+)?(energy|nad\+?|metabolism|immunity|memory|focus|longevity|stamina|sleep|cognition|lifespan|healthspan)\b/i,
  /\bextends?\s+(your\s+)?(life|lifespan|healthspan)\b/i,
  /\b(treats?|prevents?|heals?)\s+(disease|cancer|diabetes|alzheimer'?s?|arthritis|ageing|aging)\b/i,
];

// Honest disclaimers such as "we lab-tested nothing" or "we did not buy it" are allowed.
const DISCLAIMER = /\b(we|our team)\s+(do not|don't|did not|didn't|have not|haven't|never|cannot|can't|could not)\b|\b(tested|lab-tested|bought|purchased)\s+(nothing|none)\b|\bnothing (was|has been) (lab-)?tested\b/i;
// Source titles and web addresses are not our own claims, so they are not scanned.
const cleanForScan = (t) => t
  .replace(/\*\*Sources?:\*\*[\s\S]*?(\n\s*\n|$)/i, ' ')
  .replace(/\]\([^)]*\)/g, ']')
  .replace(/https?:\/\/\S+/g, ' ');
const quoteFree = (t) => t.replace(/"[^"\n]{0,400}"|“[^”\n]{0,400}”/g, ' '); // what a brand says, in quotes, is allowed
const sentences = (t) => t.split(/(?<=[.!?])\s+|\n+/);

const staticPages = new Set(['/']);
const pagesDir = path.join(ROOT, 'src', 'pages');
if (fs.existsSync(pagesDir)) {
  for (const f of fs.readdirSync(pagesDir)) {
    const m = f.match(/^(.+)\.astro$/);
    if (m && !m[1].startsWith('[') && m[1] !== 'index' && m[1] !== '404') staticPages.add(`/${m[1]}/`);
  }
}
staticPages.add('/comparisons/'); staticPages.add('/reviews/');
const articlePaths = new Set(articles.filter((a) => !a.error && !a.data.draft).map((a) => `/${a.collection}/${a.id}/`));

let knownKeys = [];
try {
  const cfg = fs.readFileSync(path.join(ROOT, 'src', 'config.ts'), 'utf8');
  const block = cfg.match(/AFFILIATE_LINKS[^=]*=\s*\{([\s\S]*?)\};/);
  if (block) knownKeys = [...block[1].matchAll(/^\s*['"]?([\w-]+)['"]?\s*:/gm)].map((m) => m[1]);
} catch {}

if (articles.length === 0) R.ok('(no real articles yet)', 'Only sample pages found. Nothing to check.');

for (const a of articles) {
  const L = a.label;
  if (a.error) { R.error(L, a.error); continue; }
  const d = a.data;
  const products = Array.isArray(d.products) ? d.products : [];
  let problems = 0;
  const err = (m) => { problems++; R.error(L, m); };
  const warn = (m) => R.warn(L, m);

  // ---- structure ----
  if (a.collection === 'comparisons' && products.length < 2) err('A comparison needs at least 2 products in the settings at the top.');
  if (a.collection === 'comparisons' && d.rating) warn('A "rating" is only meant for single-product reviews. Remove it from this comparison.');
  const names = products.map((p) => p.name);
  if (new Set(names).size !== names.length) err('Two products have the same name. Each product name must be unique.');
  if (!names.includes(d.verdict?.topPick)) err(`verdict.topPick ("${d.verdict?.topPick}") must exactly match one product name: ${names.join(' | ')}`);
  if (/^#\s/m.test(a.body)) err('The article text has a "# " heading. Do not add a main title; the site adds it. Start with "## ".');
  if (/^\s*\|.*\|\s*$/m.test(a.body)) err('The article text has a Markdown table. The site draws its own table; use bullet lists instead.');
  const words = a.body.split(/\s+/).filter(Boolean).length;
  if (words < 1500) warn(`Only ${words} words in the article text. Thin pages rank poorly; aim for 1,800 or more.`);
  if ((a.body.match(/^## /gm) || []).length < 5) warn('Fewer than 5 "##" sections. Add the standard sections.');
  if (!/\*\*Sources:\*\*/i.test(a.body)) warn('No "**Sources:**" line at the end.');
  if (!/\]\(\/methodology\/\)/.test(a.body)) warn('No link to /methodology/ in the article text.');
  if (!/clinician|doctor|physician|healthcare professional/i.test(a.body)) warn('No reminder to talk to a clinician.');
  const faqs = Array.isArray(d.faqs) ? d.faqs : [];
  if (faqs.length < 4) warn(`Only ${faqs.length} FAQ item(s); aim for 4 to 6.`);
  if ((d.title || '').length > 62) warn(`Title is ${d.title.length} characters; Google may cut it off after about 60.`);
  if ((d.description || '').length < 120) warn(`Description is ${(d.description || '').length} characters; aim for 120 to 165.`);

  // ---- dates ----
  const checked = dateStr(d.pricesCheckedDate);
  if (checked > today) err(`pricesCheckedDate (${checked}) is in the future.`);
  else if (checked && daysBetween(checked, today) > 30) warn(`Prices were last checked ${daysBetween(checked, today)} days ago (${checked}). Recheck them and update the date.`);
  if (d.updatedDate && dateStr(d.updatedDate) < dateStr(d.pubDate)) err('updatedDate is earlier than pubDate.');

  // ---- products ----
  for (const p of products) {
    if (['verified', 'partial'].includes(p.coaStatus) && !p.purity) warn(`${p.name}: add a "purity" sentence saying what the certificate shows.`);
    if (p.coaStatus === 'verified' && !p.productUrl) warn(`${p.name}: add "productUrl" (the brand's product page) so the live checker can confirm the price.`);
    if (p.affiliateKey && knownKeys.length && !knownKeys.includes(p.affiliateKey)) warn(`${p.name}: affiliateKey "${p.affiliateKey}" is not in AFFILIATE_LINKS in src/config.ts.`);
  }

  // ---- prices quoted in the text must match the maths ----
  const calc = new Set(products.map((p) => costPerGram(p).toFixed(2)));
  const allowed = new Set((d.allowedFigures || []).map((n) => Number(n).toFixed(2)));
  const fullText = readerStrings(d, a.body).map((s) => s.text).join('\n');
  const seenFig = new Set();
  for (const m of fullText.matchAll(/\$\s?(\d+(?:\.\d{1,2})?)\s*(?:per|\/)\s*gram/gi)) {
    const v = Number(m[1]).toFixed(2);
    if (seenFig.has(v)) continue;
    seenFig.add(v);
    const near = [...calc, ...allowed].some((c) => Math.abs(Number(c) - Number(v)) < 0.011);
    if (!near) err(`"$${m[1]} per gram" does not match any product's calculated cost per gram (${[...calc].map((c) => '$' + c).join(', ')}). Find that sentence. If it is about a product IN the table, the text or the settings are wrong: correct whichever disagrees with the brand's page. If it is about a product NOT in the table (a competitor mentioned in passing) and you have checked the number, add  allowedFigures: [${m[1]}]  to the settings at the top.`);
  }

  // ---- wording ----
  const allow = (d.allowClaims || []).map((s) => String(s).toLowerCase());
  const reported = new Set();
  for (const { where, text } of readerStrings(d, a.body)) {
    for (const sent of sentences(quoteFree(cleanForScan(text)))) {
      if (!sent.trim() || sent.trim().endsWith('?')) continue;
      const low = sent.toLowerCase();
      const flag = (msg) => { const k = msg + sent.slice(0, 40); if (!reported.has(k)) { reported.add(k); err(msg); } };
      for (const b of BANNED) if (low.includes(b)) flag(`Banned phrase "${b}" (${where}): "${sent.trim().slice(0, 90)}…"`);
      for (const re of NOT_OURS) if (re.test(sent) && !DISCLAIMER.test(sent)) flag(`We do not lab-test or buy products. Rewrite (${where}): "${sent.trim().slice(0, 100)}…"`);
      for (const re of CLAIMS) {
        const mm = sent.match(re);
        if (mm && !allow.includes(mm[0].toLowerCase())) flag(`Possible health claim "${mm[0]}" (${where}): "${sent.trim().slice(0, 100)}…". Put the brand's words in quotes, or rewrite. (If it is fine, add  allowClaims: ["${mm[0].toLowerCase()}"]  at the top.)`);
      }
    }
  }

  // ---- links ----
  for (const m of a.body.matchAll(/\]\((\/[^)\s#]*)\)/g)) {
    const link = m[1];
    if (!staticPages.has(link) && !articlePaths.has(link)) err(`Internal link ${link} goes to a page that does not exist (or is a draft).`);
  }
  for (const m of a.body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
    if (/[?&](awc|ref|aff|affiliate|tag|utm_[a-z]+)=/i.test(m[1])) err(`Affiliate-style link in the text: ${m[1].slice(0, 70)}… Put affiliate links in src/config.ts only.`);
    if (m[1].startsWith('http://')) warn(`Insecure (http) link: ${m[1].slice(0, 70)}`);
  }

  if (problems === 0) R.ok(L, 'Passed all offline checks.');
}

const hasErrors = R.items.some((i) => i.level === 'error');
if (STRICT && !hasErrors) {
  console.log('Article checks passed.');
  process.exit(0);
}
const { errors } = R.print('Article check (offline)');
if (errors > 0) {
  console.log('Fix the ✗ items above, save, and run:  npm run check\n');
  process.exit(1);
}
