// Live checker. Run with: npm run check   (or  npm run check:fix  to also apply safe fixes)
// It opens the web pages and certificates each article relies on and compares them with what the article says.
import fs from 'node:fs';
import YAML from 'yaml';
import { extractText, getDocumentProxy } from 'unpdf';
import { loadArticles, externalLinks, makeReporter, dateStr } from './lib.mjs';

const FIX = process.argv.includes('--fix');
const R = makeReporter();
const today = new Date().toISOString().slice(0, 10);
const UA = 'Mozilla/5.0 (compatible; BioStackCompareChecker/1.0)';
const cache = new Map();

async function get(url) {
  if (cache.has(url)) return cache.get(url);
  const p = (async () => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
      const buf = new Uint8Array(await res.arrayBuffer());
      return { status: res.status, type: res.headers.get('content-type') || '', buf };
    } catch (e) {
      return { status: 0, type: '', buf: new Uint8Array(), err: e.cause?.code || e.message };
    }
  })();
  cache.set(url, p);
  return p;
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function dateForms(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const mm = String(m).padStart(2, '0'), dd = String(d).padStart(2, '0');
  const M = MONTHS[m - 1], S = M.slice(0, 3);
  return [
    `${y}-${mm}-${dd}`, `${y}/${mm}/${dd}`, `${y}.${mm}.${dd}`, `${mm}/${dd}/${y}`, `${m}/${d}/${y}`, `${dd}/${mm}/${y}`,
    `${mm}-${dd}-${y}`, `${dd}-${mm}-${y}`, `${M} ${d}, ${y}`, `${M} ${dd}, ${y}`, `${S} ${d}, ${y}`, `${S} ${dd}, ${y}`,
    `${d} ${M} ${y}`, `${dd} ${M} ${y}`, `${d} ${S} ${y}`, `${dd}-${S}-${y}`, `${mm}/${dd}/${String(y).slice(2)}`,
  ].map(norm);
}

async function pdfText(buf) {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

for (const a of loadArticles()) {
  const L = a.label;
  if (a.error) continue;
  const d = a.data;
  const products = Array.isArray(d.products) ? d.products : [];
  const fixes = [];
  let doc = null;
  const edit = () => (doc ??= YAML.parseDocument(a.frontRaw));
  let clean = true;
  const err = (m) => { clean = false; R.error(L, m); };
  const warn = (m) => { clean = false; R.warn(L, m); };

  // 1. links in the text
  const links = externalLinks(a);
  const coaUrls = new Set(products.map((p) => p.coaUrl).filter(Boolean));
  const productUrls = new Set(products.map((p) => p.productUrl).filter(Boolean));
  await Promise.all([...links.keys()].filter((u) => !coaUrls.has(u) && !productUrls.has(u)).map((u) => get(u)));
  for (const u of links.keys()) {
    if (coaUrls.has(u) || productUrls.has(u)) continue;
    const r = await get(u);
    if (r.status >= 200 && r.status < 300) continue;
    if (r.status === 404 || r.status === 410) err(`Dead link (${r.status}): ${u}. Replace it or remove the sentence that relies on it.`);
    else if (r.status === 0) warn(`Could not reach ${hostOf(u)} (${r.err}). Open it by hand: ${u}`);
    else warn(`${hostOf(u)} answered ${r.status} (some sites block automated checks). Open it by hand: ${u}`);
  }

  // 2. certificates
  for (const [i, p] of products.entries()) {
    if (!p.coaUrl) {
      if (p.coaStatus === 'verified') err(`${p.name}: marked verified but has no coaUrl.`);
      continue;
    }
    const r = await get(p.coaUrl);
    const down = (why) => {
      if (p.coaStatus === 'verified') {
        if (FIX) {
          edit().setIn(['products', i, 'coaStatus'], 'partial'); fixes.push('coaStatus');
          warn(`${p.name}: marked "verified" but ${why}. FIXED: changed to "partial". Re-read the article text about this product and make sure it does not claim more than that.`);
        } else err(`${p.name}: marked "verified" but ${why}. Run  npm run check:fix  to downgrade it to "partial".`);
      } else warn(`${p.name}: ${why}.`);
    };
    if (r.status === 0) { warn(`${p.name}: could not reach the certificate (${r.err}). Open it by hand: ${p.coaUrl}`); continue; }
    if (r.status === 404 || r.status === 410) { down(`the certificate link is dead (${r.status})`); continue; }
    if (r.status < 200 || r.status >= 300) { warn(`${p.name}: certificate link answered ${r.status}. Open it by hand: ${p.coaUrl}`); continue; }
    let text = '';
    try { text = await pdfText(r.buf); } catch { warn(`${p.name}: the certificate is not a readable PDF. Open it by hand: ${p.coaUrl}`); continue; }
    if (text.replace(/\s/g, '').length < 80) { warn(`${p.name}: the certificate has no readable text (a scanned image?). Read it by hand: ${p.coaUrl}`); continue; }
    const hay = norm(text);
    const lotToken = String(p.lot ?? '').trim().split(/\s+/)[0];
    const problems = [];
    if (lotToken && !hay.includes(norm(lotToken))) problems.push(`lot number "${lotToken}" does not appear in the PDF`);
    if (p.coaDate && !dateForms(dateStr(p.coaDate)).some((f) => hay.includes(f))) problems.push(`report date ${dateStr(p.coaDate)} does not appear in the PDF`);
    const labTok = String(p.lab ?? '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !['laboratories', 'laboratory', 'labs', 'analytical', 'testing', 'services', 'nutritional', 'with', 'from'].includes(t))[0];
    if (labTok && !hay.includes(labTok)) problems.push(`lab name "${p.lab}" does not appear in the PDF`);
    if (problems.length) down(`the certificate does not match the article: ${problems.join('; ')}`);
  }

  // 3. prices
  let allConfirmed = products.length > 0;
  for (const p of products) {
    if (!p.productUrl) { allConfirmed = false; R.warn(L, `${p.name}: no productUrl in the settings, so its price was not checked.`); clean = false; continue; }
    const r = await get(p.productUrl);
    if (r.status < 200 || r.status >= 300) { allConfirmed = false; warn(`${p.name}: product page answered ${r.status || r.err}. Check the price by hand: ${p.productUrl}`); continue; }
    const html = new TextDecoder().decode(r.buf);
    const price = Number(p.price);
    const forms = new Set([price.toFixed(2), String(price)]);
    if (Number.isInteger(price)) forms.add(`${price}.0`);
    const esc = (f) => f.replace('.', '\\.');
    const re = new RegExp([...forms].map((f) => `(?<![\\d.,])${esc(f)}(?!\\.?\\d)`).join('|'));
    if (re.test(html)) continue;
    allConfirmed = false;
    warn(`${p.name}: the price $${Number(p.price).toFixed(2)} was not found on the product page. It may have changed (or the page loads prices with JavaScript). Check ${p.productUrl}, then update price and the numbers in the text.`);
  }
  if (allConfirmed && dateStr(d.pricesCheckedDate) !== today) {
    if (FIX) { edit().set('pricesCheckedDate', today); fixes.push('pricesCheckedDate'); R.ok(L, `Every price was confirmed on the brand's page, so pricesCheckedDate was set to ${today}.`); }
    else R.ok(L, `Every price was confirmed today. Run  npm run check:fix  to stamp pricesCheckedDate ${today}.`);
  }

  if (fixes.length && doc) {
    fs.writeFileSync(a.full, `---\n${doc.toString({ lineWidth: 0 }).trimEnd()}\n---\n${a.body}`);
  }
  if (clean && !fixes.length) R.ok(L, 'Links, certificates and prices all checked out.');
}

const { errors } = R.print('Live check (links, certificates, prices)');
if (errors > 0) process.exit(1);
