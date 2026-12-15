const PROVIDERS = { anipy: 'ANIPY_API_URL', consumet: 'CONSUMET_API_URL', wajik: 'WAJIK_API_URL', kumanime: 'KUMANIME_API_URL' };
export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  const provider = Array.isArray(req.query.provider) ? req.query.provider[0] : req.query.provider;
  const rawPath = Array.isArray(req.query.path) ? req.query.path[0] : req.query.path;
  const key = PROVIDERS[provider];
  if (!key) return res.status(400).json({ error: 'Unknown provider' });
  const base = process.env[key];
  if (!base) return res.status(503).json({ error: 'Provider is not configured', provider, missingEnvironmentVariable: key });
  if (typeof rawPath !== 'string' || !rawPath.startsWith('/') || rawPath.startsWith('//') || rawPath.includes('..')) return res.status(400).json({ error: 'Invalid provider path' });
  try {
    const baseUrl = new URL(base);
    if (!['https:', 'http:'].includes(baseUrl.protocol)) return res.status(400).json({ error: 'Invalid provider base URL' });
    const target = new URL(rawPath, baseUrl);
    if (target.origin !== baseUrl.origin) return res.status(400).json({ error: 'Provider path escaped base URL' });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let upstream;
    try { upstream = await fetch(target, { signal: controller.signal, headers: { 'User-Agent': 'AnimeStudio/1.0', Accept: 'application/json, text/plain, */*' } }); }
    finally { clearTimeout(timer); }
    const body = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    return res.send(body);
  } catch (error) {
    return res.status(error?.name === 'AbortError' ? 504 : 502).json({ error: 'Provider request failed', provider, detail: error?.name === 'AbortError' ? 'Request timed out' : String(error?.message || 'Unknown error') });
  }
}
