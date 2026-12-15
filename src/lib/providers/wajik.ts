import type { StreamProviderAdapter } from './anipy';
import { buildProxiedStreamUrl } from '../utils';

interface WajikSearchResponse {
  data?: {
    animeList?: Array<{
      animeId?: string;
      title?: string;
    }>;
  };
}

interface WajikDetailResponse {
  data?: {
    episodeList?: Array<{
      episodeId?: string;
      title?: number | string;
    }>;
  };
}

interface WajikEpisodeResponse {
  data?: {
    defaultStreamingUrl?: string;
    server?: {
      qualities?: Array<{
        title?: string;
        serverList?: Array<{
          title?: string;
          serverId?: string;
        }>;
      }>;
    };
    downloadUrl?: {
      qualities?: Array<{
        urls?: Array<{ url?: string }>;
      }>;
    };
  };
}

interface WajikServerResponse {
  data?: {
    url?: string;
  };
}

async function fetchWajikJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(
    `/api/proxy/json?provider=wajik&path=${encodeURIComponent(path)}`,
    { signal },
  );
  if (!res.ok) {
    throw new Error(`Wajik HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const wajikProvider: StreamProviderAdapter = {
  name: 'wajik',
  label: 'Wajik Sub ID (Server 3)',
  priority: 3,
  subtitleLang: 'Indonesia',
  async fetchStream(animeTitle: string, episode: number, signal: AbortSignal) {
    const search = await fetchWajikJson<WajikSearchResponse>(
      `/samehadaku/search?q=${encodeURIComponent(animeTitle)}`,
      signal,
    );
    const animeId = search.data?.animeList?.[0]?.animeId;
    if (!animeId) {
      return null;
    }

    const detail = await fetchWajikJson<WajikDetailResponse>(
      `/samehadaku/anime/${encodeURIComponent(animeId)}`,
      signal,
    );
    const epItem = detail.data?.episodeList?.find((e) => Number(e.title) === episode);
    if (!epItem?.episodeId) {
      return null;
    }

    const epData = await fetchWajikJson<WajikEpisodeResponse>(
      `/samehadaku/episode/${encodeURIComponent(epItem.episodeId)}`,
      signal,
    );

    const directUrl = epData.data?.defaultStreamingUrl;
    const sources: Array<{ url: string; quality: string; isM3U8: boolean; proxiedUrl: string }> = [];

    if (directUrl && (directUrl.includes('.m3u8') || directUrl.includes('.mp4'))) {
      const isM3U8 = directUrl.includes('.m3u8');
      sources.push({
        url: directUrl,
        quality: 'Sub Indo',
        isM3U8,
        proxiedUrl: isM3U8 ? buildProxiedStreamUrl(directUrl) : `/api/proxy/segment?url=${encodeURIComponent(directUrl)}`,
      });
    }

    const serverCandidates = epData.data?.server?.qualities || [];
    for (const q of serverCandidates) {
      const firstServer = q.serverList?.[0];
      if (firstServer?.serverId) {
        try {
          const resolved = await fetchWajikJson<WajikServerResponse>(
            `/samehadaku/server/${encodeURIComponent(firstServer.serverId)}`,
            signal,
          );
          const url = resolved.data?.url;
          if (url && (url.includes('.m3u8') || url.includes('.mp4'))) {
            const isM3U8 = url.includes('.m3u8');
            sources.push({
              url,
              quality: q.title || '720p',
              isM3U8,
              proxiedUrl: isM3U8 ? buildProxiedStreamUrl(url) : `/api/proxy/segment?url=${encodeURIComponent(url)}`,
            });
          }
        } catch {
          // Try next quality entry
        }
      }
    }

    if (sources.length === 0) {
      return null;
    }

    const downloadUrl =
      epData.data?.downloadUrl?.qualities?.[0]?.urls?.[0]?.url ?? null;

    return {
      sources,
      subtitles: [], // Hardsub Indonesia
      downloadUrl,
    };
  },
};
