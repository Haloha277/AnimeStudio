import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface ProviderEndpointConfig {
  name: string;
  baseUrl: string;
  healthPath: string;
  priority: number;
  subtitleLang: string;
}

const STREAM_PROVIDERS: Record<string, ProviderEndpointConfig> = {
  anipy: {
    name: 'anipy',
    baseUrl: (process.env.ANIPY_API_URL || 'https://anipy.vercel.app').replace(/\/+$/, ''),
    healthPath: '/',
    priority: 1,
    subtitleLang: 'ID / EN',
  },
  consumet: {
    name: 'consumet',
    baseUrl: (process.env.CONSUMET_API_URL || 'https://api.consumet.org').replace(/\/+$/, ''),
    healthPath: '/',
    priority: 2,
    subtitleLang: 'EN / Multi',
  },
  wajik: {
    name: 'wajik',
    baseUrl: (process.env.WAJIK_API_URL || 'https://wajik-anime-api.vercel.app').replace(/\/+$/, ''),
    healthPath: '/',
    priority: 3,
    subtitleLang: 'Indonesia',
  },
  kumanime: {
    name: 'kumanime',
    baseUrl: (process.env.KUMANIME_API_URL || 'https://kumanime-api.vercel.app').replace(/\/+$/, ''),
    healthPath: '/',
    priority: 4,
    subtitleLang: 'Indonesia',
  },
};

function isAllowedExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'AnimeStudio/1.0 (+https://animestudio.app)',
        Accept: 'application/json, text/plain, */*',
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'AnimeStudio', timestamp: Date.now() });
  });

  // AniList GraphQL proxy
  app.post('/api/metadata/anilist', async (req: Request, res: Response) => {
    try {
      const response = await fetchWithTimeout(
        'https://graphql.anilist.co',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(req.body),
        },
        8000,
      );

      const text = await response.text();
      res.status(response.status).type('application/json').send(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AniList upstream timeout';
      res.status(502).json({ error: message, provider: 'anilist' });
    }
  });

  // Jikan REST v4 proxy
  app.get('/api/metadata/jikan', async (req: Request, res: Response) => {
    try {
      const endpoint = typeof req.query.endpoint === 'string' ? req.query.endpoint : '/anime';
      if (!endpoint.startsWith('/')) {
        res.status(400).json({ error: 'Invalid Jikan endpoint path' });
        return;
      }

      const params = new URLSearchParams();
      for (const [key, val] of Object.entries(req.query)) {
        if (key !== 'endpoint' && typeof val === 'string') {
          params.set(key, val);
        }
      }

      const qs = params.toString();
      const targetUrl = `https://api.jikan.moe/v4${endpoint}${qs ? `?${qs}` : ''}`;
      const response = await fetchWithTimeout(targetUrl, { method: 'GET' }, 8000);
      const text = await response.text();
      res.status(response.status).type('application/json').send(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Jikan upstream timeout';
      res.status(502).json({ error: message, provider: 'jikan' });
    }
  });

  // Provider health check endpoint
  app.get('/api/providers/health', async (_req: Request, res: Response) => {
    const checks = await Promise.all(
      Object.values(STREAM_PROVIDERS).map(async (provider) => {
        const start = performance.now();
        try {
          const response = await fetchWithTimeout(
            `${provider.baseUrl}${provider.healthPath}`,
            { method: 'GET' },
            4000,
          );
          const latencyMs = Math.round(performance.now() - start);
          const healthy = response.status < 500;
          return {
            name: provider.name,
            baseUrl: provider.baseUrl,
            priority: provider.priority,
            subtitleLang: provider.subtitleLang,
            healthy,
            statusCode: response.status,
            latencyMs,
            checkedAt: Date.now(),
            error: healthy ? null : `HTTP ${response.status}`,
          };
        } catch (err) {
          const latencyMs = Math.round(performance.now() - start);
          return {
            name: provider.name,
            baseUrl: provider.baseUrl,
            priority: provider.priority,
            subtitleLang: provider.subtitleLang,
            healthy: false,
            statusCode: 0,
            latencyMs,
            checkedAt: Date.now(),
            error: err instanceof Error ? err.message : 'Unreachable',
          };
        }
      }),
    );

    res.json({ providers: checks });
  });

  // Safe JSON proxy restricted strictly to registered stream providers
  app.get('/api/proxy/json', async (req: Request, res: Response) => {
    const providerKey = typeof req.query.provider === 'string' ? req.query.provider : '';
    const rawPath = typeof req.query.path === 'string' ? req.query.path : '';

    const provider = STREAM_PROVIDERS[providerKey];
    if (!provider) {
      res.status(400).json({ error: 'Unknown stream provider' });
      return;
    }

    if (!rawPath.startsWith('/') || rawPath.includes('..')) {
      res.status(400).json({ error: 'Invalid provider path' });
      return;
    }

    const targetUrl = `${provider.baseUrl}${rawPath}`;
    try {
      const response = await fetchWithTimeout(targetUrl, { method: 'GET' }, 8000);
      const body = await response.text();
      if (!response.ok) {
        res.status(response.status).json({
          error: `Provider ${provider.name} returned HTTP ${response.status}`,
          detail: body.slice(0, 300),
        });
        return;
      }
      res.status(200).type('application/json').send(body);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Provider request failed';
      res.status(502).json({ error: message, provider: provider.name });
    }
  });

  // HLS manifest & VTT subtitle CORS proxy
  app.get('/api/proxy/stream', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsedUrl = isAllowedExternalUrl(rawUrl);
    if (!parsedUrl) {
      res.status(400).json({ error: 'Invalid or blocked stream URL' });
      return;
    }

    try {
      const upstream = await fetchWithTimeout(
        parsedUrl.toString(),
        {
          method: 'GET',
          headers: {
            Referer: parsedUrl.origin,
            Origin: parsedUrl.origin,
          },
        },
        8000,
      );

      if (!upstream.ok) {
        res.status(upstream.status).send(`Upstream error ${upstream.status}`);
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';
      const isPlaylist =
        parsedUrl.pathname.endsWith('.m3u8') ||
        contentType.includes('mpegurl') ||
        contentType.includes('x-mpegURL');

      if (isPlaylist) {
        const text = await upstream.text();
        const rewritten = text
          .split(/\r?\n/)
          .map((line) => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) {
              // Rewrite URI="..." inside #EXT-X-KEY or #EXT-X-MEDIA tags
              return line.replace(/URI="([^"]+)"/g, (_match, uriValue: string) => {
                try {
                  const abs = new URL(uriValue, parsedUrl).toString();
                  return `URI="/api/proxy/segment?url=${encodeURIComponent(abs)}"`;
                } catch {
                  return `URI="${uriValue}"`;
                }
              });
            }
            try {
              const absUrl = new URL(trimmed, parsedUrl).toString();
              if (absUrl.includes('.m3u8')) {
                return `/api/proxy/stream?url=${encodeURIComponent(absUrl)}`;
              }
              return `/api/proxy/segment?url=${encodeURIComponent(absUrl)}`;
            } catch {
              return line;
            }
          })
          .join('\n');

        res
          .status(200)
          .set('Content-Type', 'application/vnd.apple.mpegurl')
          .set('Cache-Control', 'no-store')
          .send(rewritten);
        return;
      }

      const buffer = Buffer.from(await upstream.arrayBuffer());
      res
        .status(200)
        .set('Content-Type', contentType || 'text/vtt; charset=utf-8')
        .set('Cache-Control', 'no-store')
        .send(buffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stream proxy failed';
      res.status(502).json({ error: message });
    }
  });

  // Media segment / MP4 byte-range proxy
  app.get('/api/proxy/segment', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const parsedUrl = isAllowedExternalUrl(rawUrl);
    if (!parsedUrl) {
      res.status(400).json({ error: 'Invalid segment URL' });
      return;
    }

    try {
      const forwardHeaders: Record<string, string> = {
        Referer: parsedUrl.origin,
      };
      if (typeof req.headers.range === 'string') {
        forwardHeaders.Range = req.headers.range;
      }

      const upstream = await fetchWithTimeout(
        parsedUrl.toString(),
        { method: 'GET', headers: forwardHeaders },
        12000,
      );

      res.status(upstream.status);
      const passHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
      for (const h of passHeaders) {
        const val = upstream.headers.get(h);
        if (val) {
          res.set(h, val);
        }
      }
      res.set('Cache-Control', 'no-store');

      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.send(buffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Segment proxy failed';
      res.status(502).send(message);
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AnimeStudio] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[AnimeStudio] Fatal startup error:', err);
  process.exit(1);
});
