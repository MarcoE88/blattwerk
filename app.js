/* ===================== Blattwerk – RSS-Reader ===================== */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

/* ---------------- Einstellungen ---------------- */
const FONTS = [
  { id: 'newyork', label: 'New York', css: 'ui-serif, "New York", Georgia, serif' },
  { id: 'iowan', label: 'Iowan', css: '"Iowan Old Style", "Palatino Linotype", Georgia, serif' },
  { id: 'charter', label: 'Charter', css: 'Charter, "Bitstream Charter", Georgia, serif' },
  { id: 'palatino', label: 'Palatino', css: 'Palatino, "Palatino Linotype", "Book Antiqua", serif' },
  { id: 'georgia', label: 'Georgia', css: 'Georgia, serif' },
  { id: 'sans', label: 'San Francisco', css: '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif' },
];
const MARGINS = { s: 16, m: 26, l: 40 };
const DEFAULT_SETTINGS = {
  theme: 'paper', font: 'newyork', fontSize: 22, lineHeight: 1.6, margin: 'm',
  layout: 'pages', justify: true, autoFullText: true, showImages: true, autoRefresh: true, proxy: '', badge: true,
};
const settings = Object.assign({}, DEFAULT_SETTINGS, JSON.parse(localStorage.getItem('bw.settings') || '{}'));
const saveSettings = () => localStorage.setItem('bw.settings', JSON.stringify(settings));
// Neue Version: Schrift etwas größer, Feeds sofort neu laden
const APP_VERSION = '14';
if (localStorage.getItem('bw.ver') !== APP_VERSION) {
  if (!localStorage.getItem('bw.fs22') && settings.fontSize <= 21) settings.fontSize += 2;
  localStorage.setItem('bw.fs22', '1');
  saveSettings();
  localStorage.removeItem('bw.lastRefresh');
  localStorage.setItem('bw.ver', APP_VERSION);
}

/* ---------------- Feeds ---------------- */
const SUGGESTIONS = [
  { title: 'The Corbett Report', url: 'https://www.corbettreport.com/feed/', note: 'Alles von James Corbett · englisch' },
  { title: 'Unlimited Hangout', url: 'https://unlimitedhangout.com/feed/', note: 'Whitney Webb · englisch' },
  { title: 'OffGuardian', url: 'https://off-guardian.org/feed/', note: 'englisch' },
  { title: 'Antiwar.com', url: 'https://original.antiwar.com/feed/', note: 'Kommentare & Analysen · englisch' },
  { title: "Freedom's Phoenix", url: 'https://www.freedomsphoenix.com/', note: 'Ernest Hancock · englisch' },
  { title: 'Larken Rose', url: 'https://larkenrose.com/', note: 'englisch' },
  { title: 'Media Monarchy', url: 'https://mediamonarchy.com/feed/', note: 'englisch' },
  { title: "Corbett Report – Podcast", url: 'https://www.corbettreport.com/newrss.xml', note: 'Podcast-Folgen · englisch' },
  { title: "Corbett Report – Interviews", url: 'https://www.corbettreport.com/newinterviewrss.xml', note: 'Interviews · englisch' },
  { title: "Corbett Report – Videos", url: 'https://www.corbettreport.com/videorss.xml', note: 'Videos · englisch' },
  { title: "Questions For Corbett", url: 'https://www.corbettreport.com/qfcrss.xml', note: 'Fragen & Antworten · englisch' },
  { title: "#SolutionsWatch", url: 'https://www.corbettreport.com/solutionswatchrss.xml', note: 'Corbett Report · englisch' },
  { title: "#PropagandaWatch", url: 'https://www.corbettreport.com/propagandawatchrss.xml', note: 'Corbett Report · englisch' },
  { title: "Film, Literature and the New World Order", url: 'https://www.corbettreport.com/flnworss.xml', note: 'Corbett Report · englisch' },
  { title: "Corbett Report Radio", url: 'https://www.corbettreport.com/radiorss.xml', note: 'Radio · englisch' },
  { title: 'The Last American Vagabond – Podcast', url: 'https://www.thelastamericanvagabond.com/feed/podcast/', note: 'Ryan Cristián · englisch' },
  { title: 'The Last American Vagabond', url: 'https://www.thelastamericanvagabond.com/feed/', note: 'Artikel · englisch' },
  { title: 'Antiwar.com News', url: 'https://news.antiwar.com/feed/', note: 'Nachrichten · englisch' },
  { title: 'Consortium News', url: 'https://consortiumnews.com/feed/', note: 'englisch' },
  { title: 'The Grayzone', url: 'https://thegrayzone.com/feed/', note: 'englisch' },
  { title: 'Caitlin Johnstone', url: 'https://caitlinjohnstone.com.au/feed/', note: 'englisch' },
  { title: 'MintPress News', url: 'https://www.mintpressnews.com/feed/', note: 'englisch' },
  { title: 'Global Research', url: 'https://www.globalresearch.ca/feed', note: 'englisch' },
  { title: 'The Libertarian Institute', url: 'https://libertarianinstitute.org/feed/', note: 'englisch' },
  { title: 'NachDenkSeiten', url: 'https://www.nachdenkseiten.de/?feed=rss2', note: 'deutsch' },
  { title: 'Multipolar', url: 'https://multipolar-magazin.de/', note: 'deutsch' },
  { title: 'Overton Magazin', url: 'https://overton-magazin.de/feed/', note: 'deutsch' },
  { title: 'Telepolis', url: 'https://www.telepolis.de/news-atom.xml', note: 'deutsch' },
];
const DEFAULT_FEEDS = [0, 1, 2, 3, 4, 5, 6];

let feeds = JSON.parse(localStorage.getItem('bw.feeds') || 'null');
if (!feeds) {
  feeds = DEFAULT_FEEDS.map((i) => ({ id: hash(SUGGESTIONS[i].url), url: SUGGESTIONS[i].url, title: SUGGESTIONS[i].title }));
  localStorage.setItem('bw.feeds', JSON.stringify(feeds));
  localStorage.setItem('bw.migr', '3');
}
const saveFeeds = () => localStorage.setItem('bw.feeds', JSON.stringify(feeds));
// Vom Nutzer gewünschte Quellen einmalig abonnieren (später selbst Entferntes bleibt entfernt)
const AUTO_SUBSCRIBE = ['https://www.thelastamericanvagabond.com/feed/podcast/'];
{
  const done = JSON.parse(localStorage.getItem('bw.auto') || '[]');
  for (const url of AUTO_SUBSCRIBE) {
    if (done.includes(url)) continue;
    const sg = SUGGESTIONS.find((x) => x.url === url);
    if (!feeds.some((f) => f.url === url)) feeds.push({ id: hash(url), url, title: sg ? sg.title : '' });
    done.push(url);
  }
  localStorage.setItem('bw.auto', JSON.stringify(done));
  localStorage.setItem('bw.feeds', JSON.stringify(feeds));
}
// Nachtrag: weitere Wunschquellen einmalig abonnieren
if (localStorage.getItem('bw.migr') === '2') {
  DEFAULT_FEEDS.forEach((i) => { const s = SUGGESTIONS[i]; if (!feeds.some((f) => f.url === s.url)) feeds.push({ id: hash(s.url), url: s.url, title: s.title }); });
  localStorage.setItem('bw.feeds', JSON.stringify(feeds));
  localStorage.setItem('bw.migr', '3');
  localStorage.removeItem('bw.lastRefresh');
}
// Einmalige Umstellung: alte Standardquellen gegen die neuen tauschen
if (!['2', '3'].includes(localStorage.getItem('bw.migr'))) {
  const OLD = ['https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml', 'https://www.heise.de/rss/heise-atom.xml', 'https://rss.golem.de/rss.php?feed=ATOM1.0'];
  feeds = feeds.filter((f) => !OLD.includes(f.url));
  DEFAULT_FEEDS.forEach((i) => { const s = SUGGESTIONS[i]; if (!feeds.some((f) => f.url === s.url)) feeds.push({ id: hash(s.url), url: s.url, title: s.title }); });
  localStorage.setItem('bw.feeds', JSON.stringify(feeds));
  localStorage.setItem('bw.migr', '3');
  localStorage.removeItem('bw.lastRefresh');
}
const feedById = (id) => feeds.find((f) => f.id === id);

/* ---------------- IndexedDB ---------------- */
const DB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('blattwerk', 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('items', { keyPath: 'id' }); s.createIndex('feedId', 'feedId'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('items', mode);
      const out = fn(t.objectStore('items'));
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  };
  return {
    all: () => run('readonly', (s) => s.getAll()),
    put: (item) => run('readwrite', (s) => { s.put(item); }),
    putMany: (items) => run('readwrite', (s) => { items.forEach((i) => s.put(i)); }),
    del: (ids) => run('readwrite', (s) => { ids.forEach((id) => s.delete(id)); }),
  };
})();

const items = new Map(); // id -> item
const persist = (item) => DB.put(item).catch((e) => console.warn('IDB', e));

/* ---------------- Netzwerk (mit CORS-Proxy) ---------------- */
const PUBLIC_PROXIES = [
  { name: 'codetabs', url: (u) => 'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(u) },
  { name: 'allorigins', url: (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u) },
  { name: 'allorigins-json', url: (u) => 'https://api.allorigins.win/get?url=' + encodeURIComponent(u), json: 'contents' },
  { name: 'corsproxy', url: (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u) },
];

function decode(buf, contentType = '') {
  const head = new TextDecoder('latin1').decode(buf.slice(0, 2048));
  let enc = (contentType.match(/charset=([\w-]+)/i) || [])[1]
    || (head.match(/<\?xml[^>]*encoding=["']([\w-]+)["']/i) || [])[1]
    || (head.match(/<meta[^>]*charset=["']?([\w-]+)/i) || [])[1]
    || 'utf-8';
  try { return new TextDecoder(enc.toLowerCase()).decode(buf); } catch { return new TextDecoder('utf-8').decode(buf); }
}

async function tryRoute(route, url, signal) {
  const r = await fetch(route.url(url), { signal, redirect: 'follow' });
  if (!r.ok) throw new Error(route.name + ': HTTP ' + r.status);
  let text;
  if (route.json) {
    const data = await r.json();
    text = data[route.json] || '';
    if (/^data:/.test(text)) { // allorigins liefert Binärdaten manchmal als data:-URL
      const b = await (await fetch(text)).arrayBuffer();
      text = decode(b);
    }
  } else {
    text = decode(await r.arrayBuffer(), r.headers.get('content-type') || '');
  }
  if (!text || !text.includes('<')) throw new Error(route.name + ': keine gültige Antwort');
  return text;
}

/* Feed-Cache auf der eigenen Seite (wird per GitHub Actions alle 30 Min. befüllt) */
let cacheIndex = null;
const loadCacheIndex = () => cacheIndex || (cacheIndex = fetch('data/index.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
async function fromCache(kind, key) {
  const idx = await loadCacheIndex();
  const file = idx[kind] && idx[kind][key];
  if (!file) return null;
  try {
    const r = await fetch('data/' + file, { cache: 'no-cache' });
    if (!r.ok) return null;
    return kind === 'full' ? await r.json() : decode(await r.arrayBuffer(), r.headers.get('content-type') || '');
  } catch { return null; }
}

// Erst der eigene Cache, sonst alle Wege gleichzeitig – der schnellste gewinnt.
async function fetchText(url, timeout = 20000) {
  const cached = await fromCache('files', url);
  if (cached) return cached;
  const routes = [];
  if (settings.proxy && settings.proxy.includes('{url}')) {
    routes.push({ name: 'eigener Proxy', url: (u) => settings.proxy.replace('{url}', encodeURIComponent(u)) });
  }
  routes.push({ name: 'direkt', url: (u) => u });
  routes.push(...PUBLIC_PROXIES);
  const ctrls = routes.map(() => new AbortController());
  const timer = setTimeout(() => ctrls.forEach((c) => c.abort()), timeout);
  try {
    return await Promise.any(routes.map((route, i) => tryRoute(route, url, ctrls[i].signal).then((text) => {
      ctrls.forEach((c, j) => j !== i && c.abort());
      return text;
    })));
  } catch (e) {
    throw new Error('Kein Abruf möglich (Proxys nicht erreichbar)');
  } finally { clearTimeout(timer); }
}

/* ---------------- Feed-Parser ---------------- */
const kids = (el, name) => Array.from(el ? el.children : []).filter((c) => (c.localName || c.nodeName).toLowerCase() === name);
const kid = (el, ...names) => { for (const n of names) { const k = kids(el, n)[0]; if (k) return k; } return null; };
const txt = (el, ...names) => { const k = kid(el, ...names); return k ? k.textContent.trim() : ''; };

function stripTags(html) {
  const d = new DOMParser().parseFromString('<body>' + html, 'text/html');
  return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
}

function atomContent(el) {
  if (!el) return '';
  const type = (el.getAttribute('type') || '').toLowerCase();
  if (type === 'xhtml') {
    const div = Array.from(el.children)[0] || el;
    return Array.from(div.childNodes).map((n) => n.outerHTML || esc(n.textContent)).join('');
  }
  if (type === 'text' || type === '') return type === 'text' ? esc(el.textContent) : el.textContent;
  return el.textContent;
}

function parseFeed(text, feedUrl) {
  let doc = new DOMParser().parseFromString(text.replace(/^﻿/, '').trim(), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) doc = new DOMParser().parseFromString(text, 'text/html');
  const root = doc.documentElement;
  const rootName = (root.localName || '').toLowerCase();
  const isAtom = rootName === 'feed' || (!!doc.querySelector('feed > entry') && !doc.querySelector('channel'));
  const channel = doc.getElementsByTagName('channel')[0];
  const isRss = rootName === 'rss' || rootName === 'rdf' || !!channel;
  if (!isAtom && !isRss) return null;

  const feed = { title: '', link: '', items: [] };
  if (isAtom) {
    const fr = rootName === 'feed' ? root : doc.querySelector('feed');
    feed.title = txt(fr, 'title');
    const l = kids(fr, 'link').find((x) => (x.getAttribute('rel') || 'alternate') === 'alternate');
    feed.link = l ? l.getAttribute('href') : '';
    for (const e of kids(fr, 'entry')) {
      const links = kids(e, 'link');
      const alt = links.find((x) => (x.getAttribute('rel') || 'alternate') === 'alternate') || links[0];
      const encl = links.find((x) => x.getAttribute('rel') === 'enclosure' && /^image/.test(x.getAttribute('type') || ''));
      const content = atomContent(kid(e, 'content'));
      const summary = atomContent(kid(e, 'summary'));
      const author = kid(e, 'author');
      feed.items.push({
        guid: txt(e, 'id'), link: alt ? alt.getAttribute('href') : '',
        title: stripTags(txt(e, 'title')), date: txt(e, 'published', 'updated', 'issued', 'modified'),
        content, summary, author: author ? txt(author, 'name') : '',
        image: (encl && encl.getAttribute('href')) || mediaImage(e),
        audio: (links.find((x) => x.getAttribute('rel') === 'enclosure' && (/^audio/.test(x.getAttribute('type') || '') || AUDIO_RE.test(x.getAttribute('href') || ''))) || { getAttribute: () => '' }).getAttribute('href'),
      });
    }
  } else {
    feed.title = txt(channel, 'title');
    feed.link = txt(channel, 'link');
    const itemEls = channel && kids(channel, 'item').length ? kids(channel, 'item') : kids(root, 'item');
    for (const e of itemEls) {
      const encl = kids(e, 'enclosure').find((x) => /^image/.test(x.getAttribute('type') || '') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(x.getAttribute('url') || ''));
      const guid = txt(e, 'guid');
      let link = txt(e, 'link');
      if (!link && /^https?:/.test(guid)) link = guid;
      feed.items.push({
        guid, link, title: stripTags(txt(e, 'title')),
        date: txt(e, 'pubdate', 'date', 'published', 'updated'),
        content: txt(e, 'encoded'), summary: txt(e, 'description'),
        author: txt(e, 'creator', 'author'),
        image: (encl && encl.getAttribute('url')) || mediaImage(e),
        audio: ((kids(e, 'enclosure').find((x) => /^audio/.test(x.getAttribute('type') || '') || AUDIO_RE.test(x.getAttribute('url') || ''))) || { getAttribute: () => '' }).getAttribute('url'),
      });
    }
  }
  const base = feed.link || feedUrl;
  feed.items.forEach((it) => { try { if (it.link) it.link = new URL(it.link, base).href; } catch {} });
  return feed;
}

function mediaImage(e) {
  for (const n of ['thumbnail', 'content']) {
    for (const m of kids(e, n)) {
      const url = m.getAttribute('url');
      if (url && (n === 'thumbnail' || /^image/.test(m.getAttribute('type') || m.getAttribute('medium') || 'image'))) return url;
    }
  }
  const group = kid(e, 'group');
  return group ? mediaImage(group) : '';
}

function discoverFeedLink(html, pageUrl) {
  const d = new DOMParser().parseFromString(html, 'text/html');
  const l = d.querySelector('link[rel~="alternate"][type*="rss"], link[rel~="alternate"][type*="atom"], link[rel~="alternate"][type*="feed"]');
  if (!l) return null;
  try { return new URL(l.getAttribute('href'), pageUrl).href; } catch { return null; }
}

/* ---------------- HTML säubern ---------------- */
const DROP = 'script,style,link,meta,noscript,form,input,button,select,textarea,object,embed,svg,canvas,template,iframe[src*="ads"],[aria-hidden="true"]';
const AUDIO_RE = /\.(mp3|m4a|aac|ogg|oga|opus|wav)(\?|#|$)/i;
const ALLOWED_ATTR = { audio: ['src', 'controls'], a: ['href', 'title'], img: ['src', 'alt', 'title', 'srcset'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], ol: ['start'], video: ['src', 'poster', 'controls'], source: ['src', 'type'] };

function sanitize(html, baseUrl) {
  const doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
  const body = doc.body;
  const abs = (u) => { try { return new URL(u, baseUrl).href; } catch { return ''; } };

  body.querySelectorAll('img').forEach((img) => {
    const lazy = img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('data-original');
    if (lazy) img.setAttribute('src', lazy);
    const ds = img.getAttribute('data-srcset');
    if (ds) img.setAttribute('srcset', ds);
    const w = +img.getAttribute('width'), h = +img.getAttribute('height');
    if ((w && w < 4) || (h && h < 4) || /feedburner|pixel|tracking|\/stat\?|vgwort/i.test(img.getAttribute('src') || '')) img.remove();
  });
  body.querySelectorAll('iframe').forEach((f) => {
    const src = abs(f.getAttribute('src') || '');
    if (!src) return f.remove();
    const a = doc.createElement('a');
    a.className = 'embed-link'; a.href = src;
    a.textContent = /youtube|youtu\.be|vimeo/.test(src) ? '▶ Video öffnen' : '↗ Eingebetteten Inhalt öffnen';
    f.replaceWith(a);
  });
  body.querySelectorAll(DROP).forEach((n) => n.remove());

  const walk = (el) => {
    for (const child of Array.from(el.children)) {
      const tag = child.localName;
      const keep = ALLOWED_ATTR[tag] || [];
      for (const attr of Array.from(child.attributes)) {
        if (!keep.includes(attr.name)) child.removeAttribute(attr.name);
      }
      if (tag === 'a') {
        const href = abs(child.getAttribute('href') || '');
        if (!/^(https?|mailto):/i.test(href)) child.removeAttribute('href');
        else { child.setAttribute('href', href); child.setAttribute('target', '_blank'); child.setAttribute('rel', 'noopener noreferrer'); }
      }
      if (tag === 'img' || tag === 'video' || tag === 'source' || tag === 'audio') {
        const src = abs(child.getAttribute('src') || '');
        if (!/^https?:/i.test(src)) { if (tag === 'img') { child.remove(); continue; } child.removeAttribute('src'); }
        else child.setAttribute('src', src);
        if (child.hasAttribute('srcset')) {
          child.setAttribute('srcset', child.getAttribute('srcset').split(',').map((p) => {
            const [u, d] = p.trim().split(/\s+/); return abs(u) + (d ? ' ' + d : '');
          }).join(', '));
        }
        if (tag === 'img') child.setAttribute('decoding', 'async');
        if (tag === 'video' || tag === 'audio') { child.setAttribute('controls', ''); child.setAttribute('preload', 'none'); }
      }
      walk(child);
    }
  };
  walk(body);
  // leere Absätze & Container entfernen
  body.querySelectorAll('p, div, span, section').forEach((n) => {
    if (!n.textContent.trim() && !n.querySelector('img,video,a.embed-link')) n.remove();
  });
  // Restore embed-link classes (attribute pass removed them)
  body.querySelectorAll('a').forEach((a) => { if (/^(▶|↗)/.test(a.textContent)) a.className = 'embed-link'; });
  return body.innerHTML;
}

/* ---------------- Volltext (Readability) ---------------- */
let readabilityLoaded;
const loadReadability = () => readabilityLoaded || (readabilityLoaded = new Promise((res, rej) => {
  const s = document.createElement('script');
  s.src = 'vendor/Readability.js'; s.onload = res; s.onerror = rej;
  document.head.appendChild(s);
}));

async function fetchFullText(item) {
  if (!item.link) throw new Error('Kein Link');
  const cached = await fromCache('full', item.link);
  if (cached && cached.html) return { html: sanitize(cached.html, item.link), byline: cached.byline || '' };
  const [html] = await Promise.all([fetchText(item.link), loadReadability()]);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const base = doc.createElement('base');
  base.href = item.link;
  doc.head.prepend(base);
  const art = new Readability(doc, { charThreshold: 300 }).parse();
  if (art && art.content) {
    // doppelte Überschrift (steht schon im Kopf) entfernen
    const tmp = new DOMParser().parseFromString('<body>' + art.content, 'text/html');
    tmp.querySelectorAll('h1').forEach((h) => h.remove());
    const norm = (t) => t.toLowerCase().replace(/\W+/g, ' ').trim();
    const firstHead = tmp.querySelector('h2, h3');
    const firstPara = tmp.querySelector('p');
    if (firstHead && (!firstPara || firstHead.compareDocumentPosition(firstPara) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      const a = norm(firstHead.textContent), b = norm(item.title);
      if (a && (b.includes(a) || a.includes(b))) firstHead.remove();
    }
    art.content = tmp.body.innerHTML;
  }
  if (!art || !art.content || (art.textContent || '').trim().length < 200) throw new Error('Kein Artikeltext gefunden');
  return { html: sanitize(art.content, item.link), byline: art.byline || '' };
}

/* ---------------- Aktualisieren ---------------- */
let refreshing = false;
const feedErrors = {};

function makeItem(feed, raw) {
  const key = raw.guid || raw.link || raw.title;
  const d = Date.parse(raw.date);
  return {
    id: feed.id + ':' + hash(key),
    feedId: feed.id,
    title: raw.title || '(ohne Titel)',
    link: raw.link,
    author: raw.author,
    date: isNaN(d) ? Date.now() : d,
    content: raw.content || raw.summary || '',
    summary: stripTags(raw.summary || raw.content || '').slice(0, 300),
    image: raw.image || '',
    audio: raw.audio || '',
    read: false, starred: false, fetchedAt: Date.now(),
  };
}

async function refreshFeed(feed) {
  try {
    const text = await fetchText(feed.url);
    let parsed = parseFeed(text, feed.url);
    if (!parsed) {
      const found = discoverFeedLink(text, feed.url);
      if (!found) throw new Error('Kein Feed gefunden');
      feed.url = found;
      parsed = parseFeed(await fetchText(found), found);
      if (!parsed) throw new Error('Feed nicht lesbar');
    }
    if (!feed.title || feed.title === feed.url) feed.title = parsed.title || new URL(feed.url).hostname;
    feed.site = parsed.link || feed.site || '';
    const changed = [];
    for (const raw of parsed.items) {
      const fresh = makeItem(feed, raw);
      if (fresh.date < BACKFILL_SINCE && !items.has(fresh.id)) continue; // keine uralten Archiv-Einträge
      const old = items.get(fresh.id);
      if (old) {
        if (old.content !== fresh.content || old.title !== fresh.title) {
          Object.assign(old, { title: fresh.title, content: fresh.content, summary: fresh.summary, image: fresh.image || old.image, audio: fresh.audio || old.audio });
          changed.push(old);
        }
      } else {
        thumbFromContent(fresh);
        items.set(fresh.id, fresh);
        changed.push(fresh);
      }
    }
    if (changed.length) await DB.putMany(changed);
    delete feedErrors[feed.id];
    return changed.length;
  } catch (e) {
    feedErrors[feed.id] = e.message || String(e);
    return 0;
  }
}

function thumbFromContent(item) {
  if (item.image) return true;
  const m = (item.content || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (m && !/pixel|feedburner|1x1/.test(m[1])) { item.image = m[1].replace(/&amp;/g, '&'); return true; }
  return false;
}

/* Ältere Artikel nachladen (WordPress-Feeds kennen ?paged=2,3 …) */
const BACKFILL_SINCE = Date.parse('2026-01-01T00:00:00+01:00');
const canPage = (url) => /\/feed\/?(atom\/?|rss2?\/?)?$|[?&]feed=/.test(url);
function pagedUrl(url, n) { const u = new URL(url); u.searchParams.set('paged', n); return u.href; }

async function backfillFeed(feed) {
  if (feed.backfilled === 'v2' || feedErrors[feed.id] || !canPage(feed.url)) return;
  const idx = await loadCacheIndex();
  const inCache = (u) => !!(idx.files && idx.files[u]);
  const useCache = inCache(feed.url);
  let complete = false;
  for (let n = 2; n <= 80; n++) {
    const url = pagedUrl(feed.url, n);
    if (useCache && !inCache(url)) { complete = true; break; } // der Server hat nicht mehr Seiten
    let parsed;
    try { parsed = parseFeed(await fetchText(url), feed.url); } catch { break; }
    if (!parsed || !parsed.items.length) { complete = true; break; }
    const all = parsed.items.map((r) => makeItem(feed, r));
    const fresh = all.filter((x) => !items.has(x.id) && x.date >= BACKFILL_SINCE);
    fresh.forEach((x) => { thumbFromContent(x); items.set(x.id, x); });
    if (fresh.length) { await DB.putMany(fresh); renderList(true); renderSources(); }
    if (all.some((x) => x.date < BACKFILL_SINCE)) { complete = true; break; }
  }
  if (complete) { feed.backfilled = 'v2'; saveFeeds(); }
}

async function refreshAll(onlyFeed) {
  if (refreshing) return;
  refreshing = true;
  cacheIndex = null; // neuesten Stand des Feed-Caches holen
  $('#btn-refresh').classList.add('spin');
  const list = onlyFeed ? [onlyFeed] : feeds.slice();
  let i = 0;
  const worker = async () => { while (i < list.length) { const f = list[i++]; await refreshFeed(f); renderList(true); } };
  await Promise.all([worker(), worker(), worker()]);
  saveFeeds();
  localStorage.setItem('bw.lastRefresh', Date.now());
  prune();
  refreshing = false;
  $('#btn-refresh').classList.remove('spin');
  renderList(true);
  renderSources();
  const errs = list.filter((f) => feedErrors[f.id]).length;
  if (errs) toast(errs === 1 ? '1 Quelle konnte nicht geladen werden' : `${errs} Quellen konnten nicht geladen werden`);
  // danach in Ruhe ältere Artikel holen (nacheinander, wegen der Proxy-Limits)
  for (const f of list) await backfillFeed(f);
  renderList(true); renderSources();
}

function prune() {
  const cutoff = Math.min(BACKFILL_SINCE, Date.now() - 45 * 864e5);
  const byFeed = {};
  for (const it of items.values()) (byFeed[it.feedId] = byFeed[it.feedId] || []).push(it);
  const del = [];
  for (const [fid, arr] of Object.entries(byFeed)) {
    if (!feedById(fid)) { arr.filter((x) => !x.starred).forEach((x) => del.push(x.id)); continue; }
    arr.sort((a, b) => b.date - a.date);
    arr.forEach((x, idx) => { if (!x.starred && x.read && (idx >= 2000 || x.date < cutoff)) del.push(x.id); });
  }
  if (del.length) { del.forEach((id) => items.delete(id)); DB.del(del); }
}

/* ---------------- Zeit & Format ---------------- */
const rtf = new Intl.RelativeTimeFormat('de', { numeric: 'auto' });
function relTime(ts) {
  const diff = (ts - Date.now()) / 1000;
  const a = Math.abs(diff);
  if (a < 60) return 'gerade eben';
  if (a < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (a < 7 * 86400) return rtf.format(Math.round(diff / 86400), 'day');
  return new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: a > 300 * 86400 ? 'numeric' : undefined });
}
const longDate = (ts) => new Date(ts).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
const readMinutes = (html) => Math.max(1, Math.round(stripTags(html).split(' ').length / 220));

/* ---------------- UI: Liste ---------------- */
const view = { feedId: 'all', filter: 'unread' };
let currentList = [];

function listFor(feedId, filter) {
  let arr = Array.from(items.values());
  if (feedId === 'starred') arr = arr.filter((x) => x.starred);
  else if (feedId !== 'all') arr = arr.filter((x) => x.feedId === feedId);
  else arr = arr.filter((x) => feedById(x.feedId) || x.starred);
  if (filter === 'unread') arr = arr.filter((x) => !x.read);
  if (filter === 'starred') arr = arr.filter((x) => x.starred);
  return arr.sort((a, b) => b.date - a.date);
}

function renderList(keepScroll) {
  const sc = $('#list-scroller');
  const top = sc.scrollTop;
  const filter = view.feedId === 'starred' ? 'all' : view.filter;
  // gelesene Artikel bleiben sichtbar, bis die Liste neu aufgebaut wird
  const keepIds = keepScroll ? new Set(currentList.map((x) => x.id)) : null;
  let arr = listFor(view.feedId, filter);
  if (keepIds && filter === 'unread') {
    const extra = Array.from(keepIds).map((id) => items.get(id)).filter((x) => x && x.read);
    arr = arr.concat(extra).sort((a, b) => b.date - a.date);
  }
  currentList = arr;
  const f = feedById(view.feedId);
  $('#list-title').textContent = view.feedId === 'all' ? 'Alle Artikel' : view.feedId === 'starred' ? 'Gemerkt' : (f ? f.title : '');
  const unread = listFor(view.feedId, 'unread').length;
  $('#list-sub').textContent = unread ? `${unread} ungelesen` : 'Alles gelesen';
  $$('.filters .seg').forEach((b) => b.classList.toggle('active', b.dataset.filter === filter));
  $('.filters').hidden = view.feedId === 'starred';

  const ul = $('#article-list');
  ul.innerHTML = arr.slice(0, 400).map((it) => {
    const feed = feedById(it.feedId);
    return `<li class="article-item${it.read ? ' read' : ''}" data-id="${esc(it.id)}">
      <div class="txt">
        <div class="src"><span class="dot"></span>${esc(feed ? feed.title : '')}</div>
        <h3>${esc(it.title)}</h3>
        ${it.summary ? `<p>${esc(it.summary)}</p>` : ''}
        <div class="info">${relTime(it.date)}${it.starred ? ' · <span class="star">gemerkt</span>' : ''}</div>
      </div>
      ${it.image && settings.showImages ? `<img class="thumb" src="${esc(it.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
    </li>`;
  }).join('');

  const empty = $('#list-empty');
  empty.hidden = arr.length > 0;
  if (!arr.length) {
    empty.innerHTML = refreshing ? '<strong>Wird geladen …</strong>Die Quellen werden abgerufen.'
      : !feeds.length ? '<strong>Noch keine Quellen</strong>Öffne links oben die Quellen und füge einen Feed hinzu.'
      : feeds.length && feeds.every((f) => feedErrors[f.id]) ? '<strong>Quellen nicht erreichbar</strong>Die Feeds konnten gerade nicht abgerufen werden. Tippe oben rechts auf Aktualisieren, um es erneut zu versuchen.'
      : filter === 'unread' ? '<strong>Alles gelesen</strong>Zeit für eine Tasse Tee.'
      : view.feedId === 'starred' ? '<strong>Noch nichts gemerkt</strong>Tippe im Artikel auf das Lesezeichen.'
      : '<strong>Keine Artikel</strong>Ziehe neue Artikel mit dem Pfeil oben rechts.';
  }
  $('#btn-mark-all').hidden = !unread;
  updateBadge();
  sc.scrollTop = keepScroll ? top : 0;
}

/* ---------------- UI: Quellen ---------------- */
let editing = false;
const icoFor = (f) => {
  let host = '';
  try { host = new URL(f.site || f.url).origin; } catch {}
  const letter = esc((f.title || '?').trim().charAt(0).toUpperCase());
  return host ? `<img src="${esc(host)}/favicon.ico" alt="" onerror="this.replaceWith(document.createTextNode('${letter}'))">` : letter;
};

function renderSources() {
  const total = listFor('all', 'unread').length;
  const starred = listFor('starred', 'all').length;
  $('#source-special').innerHTML = `
    <li class="source-item" data-feed="all"><span class="ico"><svg viewBox="0 0 24 24"><path d="M4 5h16M4 10h16M4 15h10M4 20h7"/></svg></span><span class="name">Alle Artikel</span><span class="count">${total || ''}</span></li>
    <li class="source-item" data-feed="starred"><span class="ico" style="color:var(--red)"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></span><span class="name">Gemerkt</span><span class="count">${starred || ''}</span></li>`;
  $('#source-list').innerHTML = feeds.map((f) => {
    const n = listFor(f.id, 'unread').length;
    const err = feedErrors[f.id];
    return `<li class="source-item" data-feed="${esc(f.id)}">
      <span class="ico">${icoFor(f)}</span>
      <span class="name">${esc(f.title || f.url)}</span>
      <span class="count${err ? ' err' : ''}" title="${esc(err || '')}">${err ? '!' : n || ''}</span>
      <button class="del" data-del="${esc(f.id)}">Entfernen</button>
      <span class="handle" aria-label="Verschieben"><svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg></span>
    </li>`;
  }).join('') || '<li class="empty" style="padding:24px">Noch keine Quellen.</li>';
  $('#source-list').classList.toggle('editing', editing);
  $('#btn-edit-sources').textContent = editing ? 'Fertig' : 'Bearbeiten';
}

/* ---------------- UI: Ansichten ---------------- */
function show(id) {
  $('#view-sources').classList.toggle('active', id === 'sources');
  $('#view-reader').classList.toggle('active', id === 'reader');
}

/* ---------------- Leser ---------------- */
const reader = { item: null, page: 0, pages: 1, mode: 'feed', loadingFull: false };
const viewport = $('#reader-viewport');
const content = $('#reader-content');

function applySettings() {
  const theme = settings.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper') : settings.theme;
  document.body.dataset.theme = theme;
  document.body.classList.toggle('layout-pages', settings.layout === 'pages');
  document.body.classList.toggle('layout-scroll', settings.layout === 'scroll');
  document.body.classList.toggle('justify', settings.justify);
  document.body.classList.toggle('no-images', !settings.showImages);
  const st = document.documentElement.style;
  st.setProperty('--read-font', (FONTS.find((f) => f.id === settings.font) || FONTS[0]).css);
  st.setProperty('--read-size', settings.fontSize + 'px');
  st.setProperty('--read-lh', settings.lineHeight);
  st.setProperty('--read-margin', MARGINS[settings.margin] + 'px');
  const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  $('meta[name="theme-color"]').setAttribute('content', bg || '#000');
  syncTypeSheet();
  if (reader.item) layoutReader(true);
}

function openArticle(id) {
  const it = items.get(id);
  if (!it) return;
  reader.item = it;
  reader.mode = it.fullHtml ? 'full' : 'feed';
  if (!it.read) { it.read = true; persist(it); }
  $('#reader-feed').textContent = (feedById(it.feedId) || {}).title || '';
  $('#btn-star').classList.toggle('on', !!it.starred);
  $('.reader-bar').classList.remove('hidden');
  renderArticle(it.progress || 0);
  show('reader');
  history.pushState({ v: 'reader' }, '', '#lesen');
  maybeFetchFull();
}

function articleBodyHtml(it) {
  if (reader.mode === 'full' && it.fullHtml) return it.fullHtml;
  if (!it._clean) it._clean = sanitize(it.content || '', it.link);
  return it._clean;
}

function audioUrl(it, body) {
  if (it.audio) return it.audio;
  const m = (body || '').match(/(?:href|src)="([^"]+\.(?:mp3|m4a|aac|ogg|oga|opus|wav)(?:\?[^"]*)?)"/i);
  return m ? m[1].replace(/&amp;/g, '&') : '';
}
function audioBox(it, body) {
  const url = audioUrl(it, body);
  if (!url) return '';
  return `<div class="audio-box">
    <audio controls preload="none" src="${esc(url)}"></audio>
    <div class="audio-actions">
      <button data-act="save-audio" data-url="${esc(url)}">⤓ Auf Gerät speichern</button>
      <a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer" download>Datei öffnen</a>
    </div>
  </div>`;
}

async function saveAudio(url, btn) {
  const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'audio.mp3');
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Lädt …';
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const blob = await r.blob();
    const file = new File([blob], name, { type: blob.type || 'audio/mpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });   // iOS: „In Dateien sichern“ wählen
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  } catch (e) {
    if (e && e.name === 'AbortError') { /* Teilen abgebrochen */ }
    else {
      // Server erlaubt keinen Direktabruf: Datei in Safari öffnen, dort Teilen → „In Dateien sichern“
      window.open(url, '_blank', 'noopener');
      toast('In Safari: Teilen → „In Dateien sichern“');
    }
  } finally { btn.disabled = false; btn.textContent = label; }
}

function renderArticle(progress = 0) {
  const it = reader.item;
  const orig = $('#btn-original');
  if (it.link) { orig.href = it.link; orig.hidden = false; } else { orig.removeAttribute('href'); orig.hidden = true; }
  const feed = feedById(it.feedId) || {};
  const body = articleBodyHtml(it);
  const author = it.fullByline || it.author;
  const isShort = stripTags(body).length < 900;
  content.innerHTML = `
    <div class="kicker">${esc(feed.title || '')}</div>
    <h1 class="title">${esc(it.title)}</h1>
    <div class="byline">${author ? esc(author) + '<br>' : ''}${esc(longDate(it.date))} · ${readMinutes(body)} Min. Lesezeit</div>
    ${reader.loadingFull ? '<div class="loading-note">Ganzer Artikel wird geladen …</div>' : ''}
    ${audioBox(it, body)}
    <div class="body">${body || '<p><em>Dieser Feed liefert keinen Text mit.</em></p>'}</div>
    <div class="end">
      <span class="fleuron">❦</span>
      ${!it.fullHtml && it.fullFailed && !reader.loadingFull ? `<p class="full-err">Der ganze Artikel konnte nicht geladen werden${it.fullError ? ' (' + esc(it.fullError) + ')' : ''}.</p>` : ''}
      <div class="actions">
        ${it.fullHtml ? `<button data-act="toggle">${reader.mode === 'full' ? 'Feed-Fassung anzeigen' : 'Ganzen Artikel anzeigen'}</button>`
          : (isShort || !settings.autoFullText) && it.link && !reader.loadingFull ? '<button data-act="full">Ganzen Artikel laden</button>' : ''}
        ${it.link ? `<a class="btn" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">Original im Browser öffnen ↗</a>` : ''}
        <button data-act="next">Nächster Artikel →</button>
      </div>
    </div>`;
  if (content.querySelector('.audio-box')) content.querySelectorAll('.body audio').forEach((a) => a.remove());
  const firstP = Array.from(content.querySelectorAll('.body p')).find((p) => p.textContent.trim().length > 120 && !p.closest('blockquote, figure, li, table'));
  if (firstP) firstP.classList.add('dropcap');
  layoutReader(false, progress);
  // nach dem Laden von Bildern neu umbrechen
  content.querySelectorAll('img').forEach((img) => {
    if (!img.complete) img.addEventListener('load', () => layoutReader(true), { once: true });
    img.addEventListener('error', () => { img.remove(); layoutReader(true); }, { once: true });
  });
}

async function maybeFetchFull(force) {
  const it = reader.item;
  if (!it || it.fullHtml || !it.link || reader.loadingFull) return;
  const short = stripTags(articleBodyHtml(it)).length < 900;
  if (!force && (!settings.autoFullText || !short || (it.fullFailed && Date.now() - (it.fullFailedAt || 0) < 30 * 60e3))) return;
  reader.loadingFull = true;
  renderArticle(currentProgress());
  try {
    const res = await fetchFullText(it);
    it.fullHtml = res.html; it.fullByline = res.byline; it.fullFailed = false; it.fullError = '';
    persist(it);
    if (reader.item === it) { reader.mode = 'full'; reader.loadingFull = false; renderArticle(0); }
  } catch (e) {
    it.fullFailed = true; it.fullFailedAt = Date.now(); it.fullError = e.message; persist(it);
    if (reader.item === it) { reader.loadingFull = false; renderArticle(currentProgress()); if (force) toast('Volltext konnte nicht geladen werden'); }
  } finally { if (reader.item === it) reader.loadingFull = false; }
}

function currentProgress() {
  if (settings.layout === 'pages') return reader.pages > 1 ? reader.page / (reader.pages - 1) : 0;
  const max = viewport.scrollHeight - viewport.clientHeight;
  return max > 0 ? viewport.scrollTop / max : 0;
}

function layoutReader(keep, progress) {
  if (keep) progress = currentProgress();
  progress = progress || 0;
  if (settings.layout === 'pages') {
    viewport.scrollTop = 0;
    const vw = viewport.clientWidth;
    const m = MARGINS[settings.margin];
    const vh = viewport.clientHeight;
    const st = document.documentElement.style;
    st.setProperty('--page-h', Math.max(200, vh - 10) + 'px');
    // breite Bildschirme: zwei Spalten ab ~ 900px
    const cols = vw >= 900 ? 2 : 1;
    const colW = (vw - 2 * m - (cols - 1) * 2 * m) / cols;
    st.setProperty('--col-w', Math.floor(colW) + 'px');
    content.style.width = (vw - 2 * m) + 'px';
    content.style.paddingTop = '10px';
    reader.step = vw;
    reader.pages = Math.max(1, Math.ceil((viewport.scrollWidth - 2) / vw));
    reader.page = Math.min(reader.pages - 1, Math.round(progress * (reader.pages - 1)));
    goPage(reader.page);
  } else {
    content.style.width = ''; content.style.paddingTop = '';
    viewport.scrollLeft = 0;
    const max = viewport.scrollHeight - viewport.clientHeight;
    viewport.scrollTop = progress * max;
    updateProgress();
  }
}

function goPage(n) {
  reader.page = Math.max(0, Math.min(reader.pages - 1, n));
  viewport.scrollLeft = reader.page * reader.step;
  updateProgress();
}

let saveT;
function updateProgress() {
  const p = currentProgress();
  $('#progress-bar').style.width = (p * 100).toFixed(1) + '%';
  $('#page-indicator').textContent = settings.layout === 'pages'
    ? `${reader.page + 1} / ${reader.pages}`
    : `${Math.round(p * 100)} %`;
  clearTimeout(saveT);
  saveT = setTimeout(() => { if (reader.item) { reader.item.progress = p; persist(reader.item); } }, 600);
}

function turn(dir) {
  if (settings.layout !== 'pages') return;
  if (dir > 0 && reader.page >= reader.pages - 1) return;
  if (dir < 0 && reader.page <= 0) return;
  content.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
  goPage(reader.page + dir);
  $('.reader-bar').classList.add('hidden');
}

function nextArticle() {
  const idx = currentList.findIndex((x) => x.id === reader.item.id);
  const next = currentList[idx + 1];
  if (!next) { toast('Das war der letzte Artikel'); return; }
  reader.item = null;
  history.replaceState({ v: 'reader' }, '', '#lesen');
  const it = items.get(next.id);
  reader.item = it; reader.mode = it.fullHtml ? 'full' : 'feed';
  if (!it.read) { it.read = true; persist(it); }
  $('#reader-feed').textContent = (feedById(it.feedId) || {}).title || '';
  $('#btn-star').classList.toggle('on', !!it.starred);
  renderArticle(0);
  maybeFetchFull();
}

function closeReader() {
  reader.item = null;
  show('list');
  renderList(true);
}

/* Gesten im Leser */
let touch = null;
viewport.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) { touch = null; return; }
  const t = e.touches[0];
  touch = { x: t.clientX, y: t.clientY, time: Date.now() };
}, { passive: true });
viewport.addEventListener('touchmove', (e) => {
  if (!touch || settings.layout !== 'pages') return;
  const t = e.touches[0];
  if (Math.abs(t.clientX - touch.x) > Math.abs(t.clientY - touch.y)) e.preventDefault();
}, { passive: false });
viewport.addEventListener('touchend', (e) => {
  if (!touch) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
  touch = null;
  if (settings.layout === 'pages' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    e.preventDefault();
    turn(dx < 0 ? 1 : -1);
  }
});
viewport.addEventListener('click', (e) => {
  if (e.target.closest('a, button')) return;
  if (getSelection().toString()) return;
  const x = e.clientX / viewport.clientWidth;
  if (settings.layout === 'pages' && x < 0.3) return turn(-1);
  if (settings.layout === 'pages' && x > 0.7) return turn(1);
  $('.reader-bar').classList.toggle('hidden');
});
viewport.addEventListener('scroll', () => { if (settings.layout === 'scroll') updateProgress(); }, { passive: true });
content.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'full') maybeFetchFull(true);
  if (act === 'toggle') { reader.mode = reader.mode === 'full' ? 'feed' : 'full'; renderArticle(0); }
  if (act === 'next') nextArticle();
  if (act === 'save-audio') saveAudio(b.dataset.url, b);
});
document.addEventListener('keydown', (e) => {
  if (!reader.item || $('.sheet:not([hidden])')) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key) && settings.layout === 'pages') { e.preventDefault(); turn(1); }
  if (['ArrowLeft', 'PageUp'].includes(e.key) && settings.layout === 'pages') { e.preventDefault(); turn(-1); }
  if (e.key === 'Escape') history.back();
});
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => reader.item && layoutReader(true), 120); });

/* ---------------- Sheets ---------------- */
function openSheet(id) {
  $$('.sheet').forEach((s) => (s.hidden = s.id !== id));
  $('#scrim').hidden = false;
}
function closeSheets() {
  $$('.sheet').forEach((s) => (s.hidden = true));
  $('#scrim').hidden = true;
}
$('#scrim').addEventListener('click', closeSheets);
// Sheet nach unten wischen zum Schließen
$$('.sheet').forEach((sheet) => {
  let y0 = null;
  sheet.addEventListener('touchstart', (e) => { y0 = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  sheet.addEventListener('touchend', (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 80) closeSheets(); y0 = null; });
});

function syncTypeSheet() {
  $$('[data-theme-pick]').forEach((b) => b.classList.toggle('active', b.dataset.themePick === settings.theme));
  $('#font-row').innerHTML = FONTS.map((f) => `<button class="font-btn${f.id === settings.font ? ' active' : ''}" data-font="${f.id}" style="font-family:${esc(f.css)}">${f.label}</button>`).join('');
  $('#font-size-val').textContent = settings.fontSize;
  $('#line-height').value = settings.lineHeight;
  $$('#margin-seg button').forEach((b) => b.classList.toggle('active', b.dataset.margin === settings.margin));
  $$('#layout-seg button').forEach((b) => b.classList.toggle('active', b.dataset.layout === settings.layout));
  $('#justify').checked = settings.justify;
  $('#auto-fulltext').checked = settings.autoFullText;
  $('#show-images').checked = settings.showImages;
  $('#auto-refresh').checked = settings.autoRefresh;
  $('#badge').checked = settings.badge;
  syncPushUi();
  if (document.activeElement !== $('#custom-proxy')) $('#custom-proxy').value = settings.proxy;
}
const setSetting = (k, v) => { settings[k] = v; saveSettings(); applySettings(); };

$('#theme-row').addEventListener('click', (e) => { const b = e.target.closest('[data-theme-pick]'); if (b) setSetting('theme', b.dataset.themePick); });
$('#font-row').addEventListener('click', (e) => { const b = e.target.closest('[data-font]'); if (b) setSetting('font', b.dataset.font); });
$('#font-smaller').addEventListener('click', () => setSetting('fontSize', Math.max(14, settings.fontSize - 1)));
$('#font-bigger').addEventListener('click', () => setSetting('fontSize', Math.min(32, settings.fontSize + 1)));
$('#line-height').addEventListener('input', (e) => setSetting('lineHeight', +e.target.value));
$('#margin-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-margin]'); if (b) setSetting('margin', b.dataset.margin); });
$('#layout-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-layout]'); if (b) setSetting('layout', b.dataset.layout); });
$('#justify').addEventListener('change', (e) => setSetting('justify', e.target.checked));
$('#auto-fulltext').addEventListener('change', (e) => setSetting('autoFullText', e.target.checked));
$('#show-images').addEventListener('change', (e) => { setSetting('showImages', e.target.checked); renderList(true); });
$('#auto-refresh').addEventListener('change', (e) => setSetting('autoRefresh', e.target.checked));
$('#badge').addEventListener('change', async (e) => {
  setSetting('badge', e.target.checked);
  if (e.target.checked && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  updateBadge();
});

/* ---------------- Badge & Push ---------------- */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function updateBadge() {
  if (!('setAppBadge' in navigator)) return;
  const n = settings.badge ? listFor('all', 'unread').length : 0;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}

function syncPushUi() {
  const st = $('#push-status'), btn = $('#btn-push');
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    st.textContent = isStandalone() ? 'Dieses Gerät unterstützt keine Push-Mitteilungen.' : 'Erst über Safari → Teilen → „Zum Home-Bildschirm“ installieren und die App von dort öffnen.';
    btn.hidden = true; return;
  }
  btn.hidden = false;
  if (Notification.permission === 'denied') { st.textContent = 'Mitteilungen sind blockiert. Erlaube sie in den iOS-Einstellungen → Mitteilungen → Blattwerk.'; btn.hidden = true; }
  else if (localStorage.getItem('bw.pushCode')) { st.textContent = 'Auf diesem Gerät eingerichtet.'; btn.textContent = 'Codes erneut anzeigen'; }
}

const bytesToB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// Eigenes VAPID-Schlüsselpaar, nur auf diesem Gerät erzeugt und gespeichert
async function vapidKeys() {
  const saved = JSON.parse(localStorage.getItem('bw.vapid') || 'null');
  if (saved) return saved;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const keys = {
    publicKey: bytesToB64(await crypto.subtle.exportKey('raw', kp.publicKey)),
    privateKey: (await crypto.subtle.exportKey('jwk', kp.privateKey)).d,
  };
  localStorage.setItem('bw.vapid', JSON.stringify(keys));
  return keys;
}
const b64ToBytes = (b) => { const p = '='.repeat((4 - (b.length % 4)) % 4); const s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };

$('#btn-push').addEventListener('click', async () => {
  try {
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { syncPushUi(); return; }
    const reg = await navigator.serviceWorker.ready;
    const keys = await vapidKeys();
    let sub = await reg.pushManager.getSubscription();
    if (sub && localStorage.getItem('bw.pushKeyUsed') !== keys.publicKey) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(keys.publicKey) });
    localStorage.setItem('bw.pushKeyUsed', keys.publicKey);
    const code = 'BW-PUSH:' + btoa(JSON.stringify({ subscription: sub.toJSON(), publicKey: keys.publicKey, feeds: feeds.map((f) => f.url), name: navigator.platform || 'Gerät' }));
    localStorage.setItem('bw.pushCode', code);
    $('#push-code').value = code;
    $('#push-secret').value = keys.privateKey;
    $('#push-code-box').hidden = false;
    syncPushUi(); updateBadge();
  } catch (err) { toast('Aktivieren fehlgeschlagen: ' + err.message); }
});
$('#btn-copy-secret').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#push-secret').value); toast('Schlüssel kopiert'); } catch { $('#push-secret').select(); }
  window.open('https://github.com/MarcoE88/blattwerk/settings/secrets/actions/new', '_blank', 'noopener');
});
$('#btn-copy-push').addEventListener('click', async () => {
  const code = $('#push-code').value;
  try { await navigator.clipboard.writeText(code); toast('Code kopiert – jetzt im Chat einfügen'); }
  catch { $('#push-code').select(); toast('Code markiert – jetzt kopieren'); }
});
$('#custom-proxy').addEventListener('change', (e) => {
  const v = e.target.value.trim();
  if (v && !v.includes('{url}')) { toast('Die Adresse muss {url} enthalten'); return; }
  setSetting('proxy', v); toast(v ? 'Eigener Proxy gespeichert' : 'Öffentliche Proxys werden genutzt');
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => settings.theme === 'auto' && applySettings());

/* ---------------- Quelle hinzufügen ---------------- */
function renderSuggestions() {
  const have = new Set(feeds.map((f) => f.url));
  $('#suggest-list').innerHTML = SUGGESTIONS.map((s, i) => `<li><span class="s-name">${esc(s.title)}<small>${esc(s.note)}</small></span>
    <button data-sugg="${i}" ${have.has(s.url) ? 'disabled' : ''}>${have.has(s.url) ? 'Abonniert' : 'Hinzufügen'}</button></li>`).join('');
}

async function addFeed(url, title) {
  url = url.trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try { url = new URL(url).href; } catch { throw new Error('Ungültige Adresse'); }
  if (feeds.some((f) => f.url === url)) throw new Error('Diese Quelle ist schon abonniert');
  const feed = { id: hash(url), url, title: title || '' };
  feeds.push(feed);
  const n = await refreshFeed(feed);
  if (feedErrors[feed.id]) {
    feeds = feeds.filter((f) => f !== feed);
    const err = feedErrors[feed.id]; delete feedErrors[feed.id];
    throw new Error(err === 'Kein Feed gefunden' ? 'Unter dieser Adresse wurde kein Feed gefunden' : 'Konnte nicht geladen werden (' + err + ')');
  }
  if (feeds.filter((f) => f.url === feed.url).length > 1) { feeds = feeds.filter((f) => f !== feed); throw new Error('Diese Quelle ist schon abonniert'); }
  saveFeeds();
  renderSources(); renderList(true);
  return { feed, n };
}

$('#add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const st = $('#add-status'); const btn = $('#add-submit');
  st.className = 'status'; st.textContent = 'Suche Feed …'; btn.disabled = true;
  try {
    const { feed, n } = await addFeed($('#add-url').value);
    st.textContent = `„${feed.title}“ hinzugefügt · ${n} Artikel`;
    $('#add-url').value = '';
    renderSuggestions();
  } catch (err) { st.className = 'status err'; st.textContent = err.message; }
  btn.disabled = false;
});
$('#suggest-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-sugg]');
  if (!b) return;
  const s = SUGGESTIONS[+b.dataset.sugg];
  b.disabled = true; b.textContent = 'Lädt …';
  try { await addFeed(s.url, s.title); b.textContent = 'Abonniert'; toast(`${s.title} hinzugefügt`); }
  catch (err) { b.disabled = false; b.textContent = 'Hinzufügen'; toast(err.message); }
});

/* ---------------- OPML ---------------- */
$('#btn-export').addEventListener('click', () => {
  const body = feeds.map((f) => `    <outline type="rss" text="${esc(f.title)}" title="${esc(f.title)}" xmlUrl="${esc(f.url)}"${f.site ? ` htmlUrl="${esc(f.site)}"` : ''}/>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head><title>Blattwerk Quellen</title></head>\n  <body>\n${body}\n  </body>\n</opml>\n`;
  const blob = new Blob([xml], { type: 'text/x-opml' });
  const file = new File([blob], 'blattwerk.opml', { type: 'text/x-opml' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'Blattwerk Quellen' }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'blattwerk.opml'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('#opml-file').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  const doc = new DOMParser().parseFromString(await file.text(), 'application/xml');
  let added = 0;
  doc.querySelectorAll('outline[xmlUrl], outline[xmlurl]').forEach((o) => {
    const url = o.getAttribute('xmlUrl') || o.getAttribute('xmlurl');
    if (!url || feeds.some((f) => f.url === url)) return;
    feeds.push({ id: hash(url), url, title: o.getAttribute('title') || o.getAttribute('text') || '', site: o.getAttribute('htmlUrl') || '' });
    added++;
  });
  saveFeeds(); renderSources(); e.target.value = '';
  toast(added ? `${added} Quellen importiert` : 'Keine neuen Quellen gefunden');
  if (added) { closeSheets(); refreshAll(); }
});
$('#btn-clear-read').addEventListener('click', () => {
  const del = Array.from(items.values()).filter((x) => x.read && !x.starred).map((x) => x.id);
  del.forEach((id) => items.delete(id)); DB.del(del);
  renderList(); renderSources(); toast(`${del.length} gelesene Artikel gelöscht`);
});

/* ---------------- Toast ---------------- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------------- Events ---------------- */
$('#article-list').addEventListener('click', (e) => { const li = e.target.closest('.article-item'); if (li) openArticle(li.dataset.id); });
$('.filters').addEventListener('click', (e) => { const b = e.target.closest('[data-filter]'); if (b) { view.filter = b.dataset.filter; renderList(); } });
$('#btn-refresh').addEventListener('click', () => refreshAll(view.feedId !== 'all' && view.feedId !== 'starred' ? feedById(view.feedId) : null));
$('#btn-mark-all').addEventListener('click', () => {
  const arr = listFor(view.feedId, 'unread');
  arr.forEach((x) => (x.read = true)); DB.putMany(arr);
  renderList(); renderSources(); toast(`${arr.length} Artikel als gelesen markiert`);
});
$('#btn-sources').addEventListener('click', () => { renderSources(); show('sources'); history.pushState({ v: 'sources' }, '', '#quellen'); });
$('#btn-close-sources').addEventListener('click', () => history.back());
$('#source-special').addEventListener('click', (e) => { const li = e.target.closest('[data-feed]'); if (li) selectFeed(li.dataset.feed); });
$('#source-list').addEventListener('click', (e) => {
  const del = e.target.closest('[data-del]');
  if (del) {
    const f = feedById(del.dataset.del);
    feeds = feeds.filter((x) => x !== f); saveFeeds(); prune();
    if (view.feedId === f.id) view.feedId = 'all';
    renderSources(); renderList(); toast(`${f.title} entfernt`);
    return;
  }
  const li = e.target.closest('[data-feed]');
  if (li && !editing) selectFeed(li.dataset.feed);
});
$('#btn-edit-sources').addEventListener('click', () => { editing = !editing; renderSources(); });

/* Quellen per Ziehen umsortieren (funktioniert mit Finger und Maus) */
(() => {
  const list = $('#source-list');
  let drag = null;
  list.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.handle');
    if (!h || !editing) return;
    e.preventDefault();
    const li = h.closest('.source-item');
    const rows = $$('.source-item', list);
    drag = { li, rows, startY: e.clientY, from: rows.indexOf(li), to: rows.indexOf(li), h: li.getBoundingClientRect().height };
    li.classList.add('dragging');
    h.setPointerCapture(e.pointerId);
  });
  list.addEventListener('pointermove', (e) => {
    if (!drag) return;
    e.preventDefault();
    const dy = e.clientY - drag.startY;
    drag.li.style.transform = `translateY(${dy}px)`;
    const to = Math.max(0, Math.min(drag.rows.length - 1, drag.from + Math.round(dy / drag.h)));
    drag.to = to;
    drag.rows.forEach((r, i) => {
      if (r === drag.li) return;
      let shift = 0;
      if (to > drag.from && i > drag.from && i <= to) shift = -drag.h;
      if (to < drag.from && i < drag.from && i >= to) shift = drag.h;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  });
  const end = () => {
    if (!drag) return;
    const { from, to } = drag;
    drag.rows.forEach((r) => { r.style.transform = ''; r.classList.remove('dragging'); });
    drag = null;
    if (from !== to) {
      const moved = feeds.splice(from, 1)[0];
      feeds.splice(to, 0, moved);
      saveFeeds();
    }
    renderSources();
  };
  list.addEventListener('pointerup', end);
  list.addEventListener('pointercancel', end);
})();
$('#btn-add-feed').addEventListener('click', () => { renderSuggestions(); $('#add-status').textContent = ''; openSheet('sheet-add'); });
$('#btn-settings').addEventListener('click', () => { syncTypeSheet(); openSheet('sheet-settings'); });
$('#btn-type').addEventListener('click', () => { syncTypeSheet(); openSheet('sheet-type'); });
$('#btn-back').addEventListener('click', () => history.back());
$('#btn-star').addEventListener('click', () => {
  const it = reader.item; if (!it) return;
  it.starred = !it.starred; persist(it);
  $('#btn-star').classList.toggle('on', it.starred);
  toast(it.starred ? 'Gemerkt' : 'Nicht mehr gemerkt');
});
$('#btn-share').addEventListener('click', async () => {
  const it = reader.item; if (!it || !it.link) return;
  if (navigator.share) { try { await navigator.share({ title: it.title, url: it.link }); } catch {} }
  else { try { await navigator.clipboard.writeText(it.link); toast('Link kopiert'); } catch { window.open(it.link, '_blank'); } }
});

function selectFeed(id) {
  view.feedId = id;
  if (id !== 'starred' && view.filter === 'starred') view.filter = 'unread';
  renderList();
  history.back();
}

addEventListener('popstate', () => {
  if (!$('#scrim').hidden) { closeSheets(); }
  if (reader.item) { saveProgressNow(); closeReader(); return; }
  show('list');
});
function saveProgressNow() { if (reader.item) { reader.item.progress = currentProgress(); persist(reader.item); } }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveProgressNow();
  else if (settings.autoRefresh && Date.now() - +(localStorage.getItem('bw.lastRefresh') || 0) > 20 * 60e3) refreshAll();
});

/* ---------------- Start ---------------- */
(async function init() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  applySettings();
  try { (await DB.all()).forEach((it) => { delete it._clean; items.set(it.id, it); }); } catch (e) { console.warn(e); }
  prune();
  renderList(); renderSources();
  const last = +(localStorage.getItem('bw.lastRefresh') || 0);
  if (!items.size || (settings.autoRefresh && Date.now() - last > 10 * 60e3)) refreshAll();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
