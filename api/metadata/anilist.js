const fetchWithTimeout = async (url, init = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...init, signal: controller.signal, headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers || {}) } }); }
  finally { clearTimeout(timer); }
};
export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const upstream = await fetchWithTimeout('https://graphql.anilist.co', { method: 'POST', body: JSON.stringify(req.body || {}) });
    const body = await upstream.text();
    res.status(upstream.status).setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    return res.send(body);
  } catch (error) {
    return res.status(error?.name === 'AbortError' ? 504 : 502).json({ error: 'AniList request failed', detail: error?.name === 'AbortError' ? 'Request timed out' : String(error?.message || 'Unknown error') });
  }
}
