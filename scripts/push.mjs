/**
 * Blattwerk Push: Nach jedem Feed-Abruf neue Artikel erkennen und eine
 * Benachrichtigung an alle registrierten Geräte schicken.
 * Braucht das Repository-Secret VAPID_PRIVATE_KEY (sonst wird nur "gesehen" gespeichert).
 */
import fs from 'node:fs';
import path from 'node:path';
import webpush from 'web-push';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const PUSH = path.join(DATA, 'push');
const quiet = new VirtualConsole();
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

fs.mkdirSync(PUSH, { recursive: true });
const config = readJson(path.join(PUSH, 'config.json'), {});
const subs = readJson(path.join(PUSH, 'subscriptions.json'), []);
const seen = readJson(path.join(PUSH, 'seen.json'), {});
const index = readJson(path.join(DATA, 'index.json'), { files: {} });
const feedUrls = readJson(path.join(DATA, 'feeds.json'), []);

function readFeed(url) {
  let file = index.files[url];
  if (!file) return null;
  if (file.endsWith('.html')) {
    // Startseite: den entdeckten Feed nehmen (gleicher Host, keine paged-Seite)
    const host = new URL(url).host;
    const alt = Object.keys(index.files).find((u) => u !== url && new URL(u).host === host && !/[?&]paged=/.test(u) && index.files[u].endsWith('.xml'));
    if (!alt) return null;
    file = index.files[alt];
  }
  let doc;
  let win;
  try { win = new JSDOM(fs.readFileSync(path.join(DATA, file)), { contentType: 'text/xml', virtualConsole: quiet }).window; doc = win.document; } catch { return null; }
  const title = (doc.querySelector('channel > title, feed > title') || {}).textContent || new URL(url).hostname;
  const items = Array.from(doc.querySelectorAll('item, entry')).map((e) => {
    const t = (Array.from(e.children).find((x) => x.localName === 'title') || {}).textContent || '';
    const l = Array.from(e.children).find((x) => x.localName === 'link');
    const g = Array.from(e.children).find((x) => x.localName === 'guid' || x.localName === 'id');
    const link = l ? (l.getAttribute('href') || l.textContent.trim()) : '';
    const d = Array.from(e.children).find((x) => ['pubdate', 'date', 'published', 'updated'].includes(x.localName.toLowerCase()));
    return { id: (g && g.textContent.trim()) || link || t, title: t.replace(/<[^>]+>/g, '').trim(), date: d ? Date.parse(d.textContent.trim()) : NaN };
  });
  win.close();
  return { title: title.trim(), items };
}

// Neue Artikel je Feed bestimmen
const fresh = {};
for (const url of feedUrls) {
  const feed = readFeed(url);
  if (!feed) continue;
  const known = new Set(seen[url] || []);
  if (seen[url]) {
    const recent = Date.now() - 3 * 864e5; // nur wirklich neue Beiträge, keine Archiv-Einträge
    const n = feed.items.filter((i) => !known.has(i.id) && !(i.date < recent));
    if (n.length) fresh[url] = { title: feed.title, items: n };
  }
  seen[url] = [...new Set([...feed.items.map((i) => i.id), ...(seen[url] || [])])].slice(0, Math.max(1000, feed.items.length));
}
fs.writeFileSync(path.join(PUSH, 'seen.json'), JSON.stringify(seen));

const total = Object.values(fresh).reduce((a, f) => a + f.items.length, 0);
console.log(`Neue Artikel: ${total}`, Object.fromEntries(Object.entries(fresh).map(([u, f]) => [f.title, f.items.length])));

const priv = process.env.VAPID_PRIVATE_KEY;
if (!priv) { console.log('Kein VAPID_PRIVATE_KEY gesetzt – keine Benachrichtigungen verschickt.'); process.exit(0); }
if (!subs.length) process.exit(0);

const keep = [];
for (const sub of subs) {
  const wanted = sub.feeds && sub.feeds.length ? sub.feeds : feedUrls;
  const mine = wanted.map((u) => fresh[u]).filter(Boolean);
  const n = mine.reduce((a, f) => a + f.items.length, 0);
  const vapid = { subject: config.subject || 'https://marcoe88.github.io/blattwerk/', publicKey: sub.publicKey || config.publicKey, privateKey: priv };
  if (!sub.welcomed) {
    try {
      await webpush.sendNotification(sub.subscription, JSON.stringify({ title: 'Blattwerk', body: 'Benachrichtigungen sind eingerichtet. Ab jetzt meldet sich Blattwerk bei neuen Artikeln.', count: 0, url: './' }), { TTL: 3600, vapidDetails: vapid });
      sub.welcomed = true;
      console.log('Begrüßung gesendet an', sub.name || '');
    } catch (e) { console.log('Begrüßung fehlgeschlagen', e.statusCode, e.body); }
  }
  if (!n) { keep.push(sub); continue; }
  const lines = mine.flatMap((f) => f.items.map((i) => `${f.title}: ${i.title}`));
  const payload = JSON.stringify({
    title: n === 1 ? '1 neuer Artikel' : `${n} neue Artikel`,
    body: lines.slice(0, 3).join('\n') + (lines.length > 3 ? `\n… und ${lines.length - 3} weitere` : ''),
    count: n,
    url: './',
  });
  try {
    await webpush.sendNotification(sub.subscription, payload, {
      TTL: 6 * 3600, urgency: 'normal',
      vapidDetails: vapid,
    });
    keep.push(sub);
    console.log('Gesendet an', sub.name || sub.subscription.endpoint.slice(0, 40));
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) console.log('Abmeldung entfernt', sub.name || '');
    else { keep.push(sub); console.log('Fehler', e.statusCode, e.body); }
  }
}
fs.writeFileSync(path.join(PUSH, 'subscriptions.json'), JSON.stringify(keep, null, 1));
