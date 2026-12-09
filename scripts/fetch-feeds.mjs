/**
 * Blattwerk Feed-Cache
 * Läuft per GitHub Actions alle 30 Minuten. Holt alle Feeds aus data/feeds.json
 * (inkl. älterer Seiten bis BACKFILL_SINCE) und den Volltext kurzer Artikel,
 * und legt alles unter data/ ab. Die App liest diese Dateien von der eigenen
 * Adresse – ganz ohne CORS-Proxy.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { JSDOM, VirtualConsole } from 'jsdom';
import { Readability } from '@mozilla/readability';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const BACKFILL_SINCE = Date.parse('2026-01-01T00:00:00+01:00');
const KEEP_DAYS = 400;
const MAX_FULL_PER_RUN = 150;
const STARTED = Date.now();
const FEED_BUDGET_MS = 10 * 60e3;   // Feeds inkl. ältere Seiten
const TOTAL_BUDGET_MS = 11 * 60e3;  // danach Volltexte abbrechen
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

const quiet = new VirtualConsole();
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitlimit')), ms))]);
const name = (u) => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const canPage = (url) => /\/feed\/?(atom\/?|rss2?\/?)?$|[?&]feed=/.test(url);
const pagedUrl = (url, n) => { const u = new URL(url); u.searchParams.set('paged', n); return u.href; };

fs.mkdirSync(path.join(DATA, 'f'), { recursive: true });
fs.mkdirSync(path.join(DATA, 't'), { recursive: true });

const feedUrls = readJson(path.join(DATA, 'feeds.json'), []);
const prev = readJson(path.join(DATA, 'index.json'), { files: {}, full: {} });
const index = { updated: new Date().toISOString(), files: {}, full: {}, errors: {} };

async function get(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, text/html;q=0.8, */*;q=0.5', 'Accept-Language': 'de,en;q=0.8' },
    redirect: 'follow', signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  return { buf, type: r.headers.get('content-type') || '' };
}

function decode(buf, type) {
  const head = buf.subarray(0, 2048).toString('latin1');
  const enc = (type.match(/charset=([\w-]+)/i) || [])[1]
    || (head.match(/<\?xml[^>]*encoding=["']([\w-]+)["']/i) || [])[1]
    || (head.match(/<meta[^>]*charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(enc.toLowerCase()).decode(buf); } catch { return buf.toString('utf8'); }
}

function store(url, buf, ext) {
  const file = `f/${name(url)}.${ext}`;
  fs.writeFileSync(path.join(DATA, file), buf);
  index.files[url] = file;
}

function parseItems(text) {
  let dom;
  try { dom = new JSDOM(text, { contentType: 'text/xml', virtualConsole: quiet }); } catch { return null; }
  const doc = dom.window.document;
  if (doc.getElementsByTagName('parsererror').length) { dom.window.close(); return null; }
  const root = (doc.documentElement.localName || '').toLowerCase();
  if (!['rss', 'rdf', 'feed'].includes(root)) { dom.window.close(); return null; }
  const kid = (el, ...n) => { for (const x of el.children) if (n.includes(x.localName.toLowerCase())) return x; return null; };
  const result = Array.from(doc.querySelectorAll('item, entry')).map((e) => {
    let link = '';
    const l = Array.from(e.children).filter((x) => x.localName === 'link');
    const alt = l.find((x) => (x.getAttribute('rel') || 'alternate') === 'alternate') || l[0];
    if (alt) link = alt.getAttribute('href') || alt.textContent.trim();
    const g = kid(e, 'guid');
    if (!link && g && /^https?:/.test(g.textContent.trim())) link = g.textContent.trim();
    const d = kid(e, 'pubdate', 'date', 'published', 'updated');
    const c = kid(e, 'encoded', 'content') || kid(e, 'description', 'summary');
    const textLen = c ? c.textContent.replace(/<[^>]*>/g, ' ').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim().length : 0;
    return { link, date: d ? Date.parse(d.textContent.trim()) : NaN, textLen };
  });
  dom.window.close();
  return result;
}

function discover(html, pageUrl) {
  const win = new JSDOM(html, { virtualConsole: quiet }).window;
  const doc = win.document;
  const l = doc.querySelector('link[rel~="alternate"][type*="rss"], link[rel~="alternate"][type*="atom"], link[rel~="alternate"][type*="feed"]');
  const href = l && l.getAttribute('href');
  win.close();
  if (!href) return null;
  try { return new URL(href, pageUrl).href; } catch { return null; }
}

const fullCandidates = [];

async function doFeed(url) {
  let { buf, type } = await get(url);
  let text = decode(buf, type);
  let items = parseItems(text);
  let feedUrl = url;
  if (!items) {
    store(url, buf, 'html'); // Startseite – die App findet den Feed-Link selbst
    feedUrl = discover(text, url);
    if (!feedUrl) throw new Error('Kein Feed gefunden');
    ({ buf, type } = await get(feedUrl));
    text = decode(buf, type);
    items = parseItems(text);
    if (!items) throw new Error('Feed nicht lesbar');
  }
  store(feedUrl, buf, 'xml');
  const all = [...items];
  if (canPage(feedUrl) && items.length && !items.some((i) => i.date < BACKFILL_SINCE)) {
    for (let n = 2; n <= 80; n++) {
      if (Date.now() - STARTED > FEED_BUDGET_MS) break;
      const pu = pagedUrl(feedUrl, n);
      if (prev.files[pu] && fs.existsSync(path.join(DATA, prev.files[pu])) && n > 3) { // ältere Seiten ändern sich kaum
        const its = parseItems(fs.readFileSync(path.join(DATA, prev.files[pu]), 'utf8')) || [];
        index.files[pu] = prev.files[pu];
        all.push(...its);
        if (!its.length || its.some((i) => i.date < BACKFILL_SINCE)) break;
        continue;
      }
      try {
        const r = await get(pu);
        const its = parseItems(decode(r.buf, r.type));
        if (!its || !its.length) break;
        store(pu, r.buf, 'xml');
        all.push(...its);
        if (its.some((i) => i.date < BACKFILL_SINCE)) break;
      } catch { break; }
    }
  }
  for (const it of all) {
    if (it.link && it.textLen < 900 && (isNaN(it.date) || it.date >= BACKFILL_SINCE)) fullCandidates.push(it.link);
  }
  return all.length;
}

async function doFull(link) {
  const file = `t/${name(link)}.json`;
  const abs = path.join(DATA, file);
  if (prev.full[link] && fs.existsSync(abs)) { index.full[link] = file; return 'cached'; }
  const { buf, type } = await get(link);
  if (buf.length > 3e6) throw new Error('Seite zu groß');
  const html = decode(buf, type);
  const dom = new JSDOM(html, { url: link, virtualConsole: quiet });
  let art;
  try { art = new Readability(dom.window.document, { charThreshold: 300 }).parse(); } finally { dom.window.close(); }
  if (!art || !art.content || (art.textContent || '').trim().length < 200) throw new Error('kein Artikeltext');
  fs.writeFileSync(abs, JSON.stringify({ html: art.content, byline: art.byline || '', fetched: Date.now() }));
  index.full[link] = file;
  return 'new';
}

// Feeds abrufen (4 parallel)
let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < feedUrls.length) {
    const url = feedUrls[i++];
    try { console.log('✓', url, await doFeed(url)); }
    catch (e) {
      index.errors[url] = e.message;
      console.log('✗', url, e.message);
      // alten Stand behalten, falls vorhanden
      for (const [u, f] of Object.entries(prev.files)) if ((u === url || u.startsWith(url)) && fs.existsSync(path.join(DATA, f))) index.files[u] = f;
    }
  }
}));

// Volltexte (bereits geholte werden wiederverwendet)
let j = 0, fresh = 0;
const fullErr = {};
const hostFails = {};
const links = [...new Set(fullCandidates)];
const fullPhase = Promise.all(Array.from({ length: 4 }, async () => {
  while (j < links.length && Date.now() - STARTED < TOTAL_BUDGET_MS + 60e3) {
    const link = links[j++];
    const host = new URL(link).hostname;
    if (!prev.full[link] && (fresh >= MAX_FULL_PER_RUN || Date.now() - STARTED > TOTAL_BUDGET_MS || (hostFails[host] || 0) >= 5)) { if (prev.full[link]) index.full[link] = prev.full[link]; continue; }
    try { if ((await withTimeout(doFull(link), 45000)) === 'new') fresh++; }
    catch (e) { const k = host + ': ' + e.message; fullErr[k] = (fullErr[k] || 0) + 1; hostFails[host] = (hostFails[host] || 0) + 1; }
  }
}));
await Promise.race([fullPhase, new Promise((r) => setTimeout(r, Math.max(30e3, TOTAL_BUDGET_MS + 90e3 - (Date.now() - STARTED))))]);
// noch nicht bearbeitete, bereits vorhandene Volltexte behalten
for (const link of links) if (!index.full[link] && prev.full[link] && fs.existsSync(path.join(DATA, prev.full[link]))) index.full[link] = prev.full[link];
// Volltexte, die gerade nicht mehr im Feed stehen, noch eine Weile behalten
const cutoff = Date.now() - KEEP_DAYS * 864e5;
for (const [link, file] of Object.entries(prev.full)) {
  if (index.full[link]) continue;
  const abs = path.join(DATA, file);
  try { if (fs.statSync(abs).mtimeMs > cutoff) index.full[link] = file; } catch {}
}

// verwaiste Dateien löschen
const used = new Set([...Object.values(index.files), ...Object.values(index.full)]);
for (const dir of ['f', 't']) {
  for (const f of fs.readdirSync(path.join(DATA, dir))) if (!used.has(`${dir}/${f}`)) fs.unlinkSync(path.join(DATA, dir, f));
}
console.log('Volltext-Fehler:', JSON.stringify(fullErr, null, 1));
fs.writeFileSync(path.join(DATA, 'index.json'), JSON.stringify(index, null, 1));
console.log(`Fertig: ${Object.keys(index.files).length} Feed-Dateien, ${Object.keys(index.full).length} Volltexte (${fresh} neu), ${Object.keys(index.errors).length} Fehler`);
process.exit(0);
