const names = ['anipy', 'consumet', 'wajik', 'kumanime'];
const keys = {
  anipy: 'ANIPY_API_URL',
  consumet: 'CONSUMET_API_URL',
  wajik: 'WAJIK_API_URL',
  kumanime: 'KUMANIME_API_URL'
};
async function check(name, index) {
  const base = process.env[keys[name]];
  if (!base) return { name, configured: false, healthy: false, statusCode: 0, priority: index + 1 };
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(new URL('/', base), {
      signal: controller.signal,
      headers: { 'User-Agent': 'AnimeStudio/1.0', Accept: 'application/json, */*' }
    });
    return { name, configured: true, healthy: response.status < 500, statusCode: response.status, latencyMs: Date.now() - started, priority: index + 1 };
  } catch (error) {
    return { name, configured: true, healthy: false, statusCode: 0, latencyMs: Date.now() - started, priority: index + 1, error: error?.name === 'AbortError' ? 'timeout' : 'unreachable' };
  } finally { clearTimeout(timer); }
}
export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  const providers = await Promise.all(names.map(check));
  return res.status(200).json({ providers });
}
