/**
 * Eigener CORS-Proxy für Blattwerk (Cloudflare Worker, kostenlos).
 * 1. dash.cloudflare.com → Workers & Pages → Create → "Hello World" Worker
 * 2. Diesen Code einfügen → Deploy
 * 3. In Blattwerk unter Einstellungen → Eigener CORS-Proxy eintragen:
 *    https://DEIN-WORKER.workers.dev/?url={url}
 */
export default {
  async fetch(request) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const target = new URL(request.url).searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) {
      return new Response('Parameter ?url= fehlt', { status: 400, headers: cors });
    }
    const upstream = await fetch(target, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Blattwerk RSS Reader)', Accept: '*/*' },
      redirect: 'follow',
      cf: { cacheTtl: 300 },
    });
    const headers = new Headers(cors);
    headers.set('Content-Type', upstream.headers.get('Content-Type') || 'text/plain');
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
