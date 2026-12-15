import { Readable } from 'node:stream';
function safeUrl(raw) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    if (!['https:', 'http:'].includes(url.protocol) || host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1' || host.startsWith('10.') || host.startsWith('192.168.') || host.startsWith('169.254.') || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === 'metadata.google.internal') return null;
    return url;
  } catch { return null; }
}
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).json({ error: 'Method not allowed' }); }
  const raw = Array.isArray(req.query.url) ? req.query.url[0] : req.query.url;
  const target = safeUrl(raw);
  if (!target) return res.status(400).json({ error: 'Invalid or blocked media URL' });
  const headers = { Referer: target.origin, Origin: target.origin };
  if (req.headers.range) headers.Range = req.headers.range;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const upstream = await fetch(target, { method: req.method, headers, signal: controller.signal });
    if (!upstream.ok) return res.status(upstream.status).send('Upstream request failed');
    const type = upstream.headers.get('content-type') || 'application/octet-stream';
    const playlist = req.method === 'GET' && (target.pathname.endsWith('.m3u8') || type.toLowerCase().includes('mpegurl'));
    if (playlist) {
      const source = await upstream.text();
      const rewritten = source.split(/\r?\n/).map(line => {
        const trimmed = line.trim();
        if (!trimmed) return line;
        if (trimmed.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_m, value) => {
          try { return 'URI="/api/proxy/segment?url=' + encodeURIComponent(new URL(value, target).toString()) + '"'; } catch { return 'URI="' + value + '"'; }
        });
        try {
          const absolute = new URL(trimmed, target).toString();
          return '/api/proxy/' + (absolute.includes('.m3u8') ? 'stream' : 'segment') + '?url=' + encodeURIComponent(absolute);
        } catch { return line; }
      }).join('\n');
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(rewritten);
    }
    res.status(upstream.status);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) { const v = upstream.headers.get(h); if (v) res.setHeader(h, v); }
    res.setHeader('Cache-Control', 'no-store');
    if (upstream.body && req.method !== 'HEAD') { Readable.fromWeb(upstream.body).pipe(res); return; }
    return res.end();
  } catch (error) {
    return res.status(error?.name === 'AbortError' ? 504 : 502).json({ error: 'Media proxy failed', detail: error?.name === 'AbortError' ? 'Request timed out' : String(error?.message || 'Unknown error') });
  } finally { clearTimeout(timer); }
}
