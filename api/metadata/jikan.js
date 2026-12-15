const fetchWithTimeout = async (url, init = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { 'User-Agent': 'AnimeStudio/1.0', Accept: 'application/json', ...(init.headers || {}) }
    });
  } finally { clearTimeout(timer); }
};
export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const raw = Array.isArray(req.query.endpoint) ? req.query.endpoint[0] : (req.query.endpoint || '/anime');
    if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('..')) return res.status(400).json({ error: 'Invalid Jikan endpoint' });
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) if (key !== 'endpoint' && typeof value === 'string') params.set(key, value);
    const url = new URL('/v4' + raw, 'https://api.jikan.moe');
    if (url.origin !== 'https://api.jikan.moe') return res.status(400).json({ error: 'Invalid endpoint' });
    url.search = params.toString();
    const upstream = await fetchWithTimeout(url);
    const body = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    return res.send(body);
  } catch (error) {
    return res.status(error?.name === 'AbortError' ? 504 : 502).json({ error: 'Jikan request failed', detail: error?.name === 'AbortError' ? 'Request timed out' : String(error?.message || 'Unknown error') });
  }
}
