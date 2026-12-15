const PROVIDERS = {
  anipy: () => process.env.ANIPY_API_URL,
  consumet: () => process.env.CONSUMET_API_URL,
  wajik: () => process.env.WAJIK_API_URL,
  kumanime: () => process.env.KUMANIME_API_URL,
};

const timeoutFetch = async (url, init = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'AnimeStudio/1.0',
        Accept: 'application/json, text/plain, */*',
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
};

const json = (res, status, body) => res.status(status).json(body);
const getQuery = (value) => Array.isArray(value) ? value[0] : value;

function safeProviderUrl(provider, rawPath) {
  const getBase = PROVIDERS[provider];
  const base = getBase?.();
  if (!base) return null;
  if (typeof rawPath !== 'string' || !rawPath.startsWith('/') || rawPath.startsWith('//') || rawPath.includes('..')) return null;
  try {
    const baseUrl = new URL(base);
    if (!['https:', 'http:'].includes(baseUrl.protocol)) return null;
    const target = new URL(rawPath, baseUrl);
    if (target.origin !== baseUrl.origin) return null;
    return target;
  } catch {
    return null;
  }
}

function safeExternalUrl(raw) {
  try {
    const url = new URL(raw);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    if (
      host === 'localhost' || host.endsWith('.localhost') ||
      host === '127.0.0.1' || host === '0.0.0.0' || host === '::1' ||
      host.startsWith('10.') || host.startsWith('192.168.') ||
      host.startsWith('169.254.') || /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === 'metadata.google.internal'
    ) return null;
    return url;
  } catch {
    return null;
  }
}

async function providerHealth(res) {
  const providers = await Promise.all(Object.keys(PROVIDERS).map(async (name, index) => {
    const base = PROVIDERS[name]();
    if (!base) return { name, configured: false, healthy: false, statusCode: 0, priority: index + 1 };
    const started = Date.now();
    try {
      const response = await timeoutFetch(new URL('/', base), {}, 5000);
      return {
        name, configured: true, healthy: response.status < 500,
        statusCode: response.status, latencyMs: Date.now() - started, priority: index + 1,
      };
    } catch (error) {
      return {
        name, configured: true, healthy: false, statusCode: 0,
        latencyMs: Date.now() - started, priority: index + 1,
        error: error.name === 'AbortError' ? 'timeout' : 'unreachable',
      };
    }
  }));
  return json(res, 200, { providers });
}

export default async function handler(req, res) {
  const pathname = new URL(req.url || '/', 'https://animestudio.local').pathname;
  const route = (pathname.startsWith('/api/') ? pathname.slice(5) : pathname).split('/').filter(Boolean).join('/');
  try {
    if (route === 'health' && req.method === 'GET') {
      return json(res, 200, { status: 'ok', service: 'AnimeStudio API', timestamp: Date.now() });
    }

    if (route === 'providers/health' && req.method === 'GET') {
      return await providerHealth(res);
    }

    if (route === 'metadata/anilist' && req.method === 'POST') {
      const upstream = await timeoutFetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body || {}),
      });
      const body = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.send(body);
    }

    if (route === 'metadata/jikan' && req.method === 'GET') {
      const endpoint = getQuery(req.query.endpoint) || '/anime';
      if (typeof endpoint !== 'string' || !endpoint.startsWith('/') || endpoint.includes('..')) {
        return json(res, 400, { error: 'Invalid Jikan endpoint' });
      }
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(req.query)) {
        if (key !== 'endpoint' && typeof value === 'string') params.set(key, value);
      }
      const upstream = await timeoutFetch(`https://api.jikan.moe/v4${endpoint}${params.size ? `?${params}` : ''}`);
      const body = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.send(body);
    }

    if (route === 'proxy/json' && req.method === 'GET') {
      const provider = getQuery(req.query.provider);
      const path = getQuery(req.query.path);
      const target = safeProviderUrl(provider, path);
      if (!target) return json(res, 400, { error: 'Unknown provider or invalid provider path' });
      const upstream = await timeoutFetch(target);
      const body = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
      return res.send(body);
    }

    if ((route === 'proxy/stream' || route === 'proxy/segment') && req.method === 'GET') {
      const target = safeExternalUrl(getQuery(req.query.url));
      if (!target) return json(res, 400, { error: 'Invalid or blocked media URL' });
      const headers = { Referer: target.origin, Origin: target.origin };
      if (req.headers.range) headers.Range = req.headers.range;
      const upstream = await timeoutFetch(target, { headers }, 20000);
      if (!upstream.ok) return res.status(upstream.status).send(`Upstream error ${upstream.status}`);

      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const isPlaylist = route === 'proxy/stream' &&
        (target.pathname.endsWith('.m3u8') || contentType.toLowerCase().includes('mpegurl'));

      if (isPlaylist) {
        const playlist = await upstream.text();
        const rewritten = playlist.split(/\r?\n/).map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return line;
          if (trimmed.startsWith('#')) {
            return line.replace(/URI="([^"]+)"/g, (_match, value) => {
              try {
                const absolute = new URL(value, target).toString();
                return `URI="/api/proxy/segment?url=${encodeURIComponent(absolute)}"`;
              } catch { return `URI="${value}"`; }
            });
          }
          try {
            const absolute = new URL(trimmed, target).toString();
            const endpoint = absolute.includes('.m3u8') ? 'stream' : 'segment';
            return `/api/proxy/${endpoint}?url=${encodeURIComponent(absolute)}`;
          } catch { return line; }
        }).join('\n');
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).send(rewritten);
      }

      res.status(upstream.status);
      for (const header of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const value = upstream.headers.get(header);
        if (value) res.setHeader(header, value);
      }
      res.setHeader('Cache-Control', 'no-store');
      if (upstream.body) {
        const { Readable } = await import('node:stream');
        Readable.fromWeb(upstream.body).pipe(res);
        return;
      }
      return res.end();
    }

    return json(res, 404, { error: 'API route not found', route });
  } catch (error) {
    const timedOut = error?.name === 'AbortError';
    return json(res, 502, {
      error: 'Upstream request failed',
      detail: timedOut ? 'Request timed out' : String(error?.message || 'Unknown error'),
    });
  }
}
