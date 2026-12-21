// Shared helpers for the article checkers. You never need to edit this file.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

export const ROOT = process.cwd();

export function loadArticles() {
  const out = [];
  for (const collection of ['reviews', 'comparisons']) {
    const dir = path.join(ROOT, 'src', 'content', collection);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!/\.(md|mdx)$/.test(file)) continue;
      const id = file.replace(/\.(md|mdx)$/, '');
      if (id.startsWith('sample-')) continue; // demo pages are not checked
      const full = path.join(dir, file);
      const raw = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n');
      const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
      const base = { collection, file, full, id, label: `${collection}/${file}` };
      if (!m) { out.push({ ...base, error: 'No frontmatter block found (the part between the two --- lines at the top).' }); continue; }
      try {
        out.push({ ...base, data: YAML.parse(m[1]) ?? {}, frontRaw: m[1], body: m[2] });
      } catch (e) {
        out.push({ ...base, error: `The settings at the top are not valid YAML: ${e.message.split('\n')[0]}` });
      }
    }
  }
  return out;
}

export const gramsPerContainer = (p) => (p.servings * p.activeMgPerServing) / 1000;
export const costPerGram = (p) => p.price / gramsPerContainer(p);
export const dateStr = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''));

export function makeReporter() {
  const items = [];
  const add = (level, label, msg) => items.push({ level, label, msg });
  return {
    error: (label, msg) => add('error', label, msg),
    warn: (label, msg) => add('warn', label, msg),
    ok: (label, msg) => add('ok', label, msg),
    items,
    print(title) {
      console.log(`\n${title}\n${'='.repeat(title.length)}`);
      const labels = [...new Set(items.map((i) => i.label))];
      for (const l of labels) {
        console.log(`\n${l}`);
        for (const i of items.filter((x) => x.label === l)) {
          const icon = i.level === 'error' ? '  ✗ FIX  ' : i.level === 'warn' ? '  ! CHECK' : '  ✓      ';
          console.log(`${icon} ${i.msg}`);
        }
      }
      const e = items.filter((i) => i.level === 'error').length;
      const w = items.filter((i) => i.level === 'warn').length;
      console.log(`\n${e} problem(s) to fix, ${w} thing(s) to look at.\n`);
      return { errors: e, warnings: w };
    },
  };
}

// Text fields a reader will see, with the places they live, for phrase scanning.
export function readerStrings(data, body) {
  const list = [];
  const skip = new Set(['coaUrl', 'productUrl', 'affiliateKey', 'lot', 'lab', 'allowedFigures', 'allowClaims', 'molecules']);
  const walk = (v, p) => {
    if (typeof v === 'string') list.push({ where: p, text: v });
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`));
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!skip.has(k)) walk(v[k], p ? `${p}.${k}` : k);
  };
  walk(data, '');
  list.push({ where: 'article text', text: body });
  return list;
}

export function externalLinks(a) {
  const urls = new Map();
  const re = /\]\((https?:\/\/[^)\s]+)\)/g;
  let m;
  while ((m = re.exec(a.body))) urls.set(m[1], 'a link in the text');
  return urls;
}
