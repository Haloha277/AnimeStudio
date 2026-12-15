import type { StreamProviderAdapter } from './anipy';
import type { SubtitleTrack } from '../../types/anime';
import { buildProxiedStreamUrl } from '../utils';

interface ConsumetSearchResponse {
  results?: Array<{
    id?: string;
    title?: string;
  }>;
}

interface ConsumetInfoResponse {
  id?: string;
  episodes?: Array<{
    id?: string;
    number?: number;
  }>;
}

interface ConsumetWatchResponse {
  sources?: Array<{
    url?: string;
    quality?: string;
    isM3U8?: boolean;
  }>;
  subtitles?: Array<{
    url?: string;
    lang?: string;
  }>;
  download?: string;
}

async function fetchConsumetJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(
    `/api/proxy/json?provider=consumet&path=${encodeURIComponent(path)}`,
    { signal },
  );
  if (!res.ok) {
    throw new Error(`Consumet HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const consumetProvider: StreamProviderAdapter = {
  name: 'consumet',
  label: 'Consumet (Server 2)',
  priority: 2,
  subtitleLang: 'EN / Multi',
  async fetchStream(animeTitle: string, episode: number, signal: AbortSignal) {
    // Primary Consumet route: animeunity
    const searchRes = await fetchConsumetJson<ConsumetSearchResponse>(
      `/anime/animeunity/search/${encodeURIComponent(animeTitle)}`,
      signal,
    );

    const match = searchRes.results?.[0];
    if (!match?.id) {
      return null;
    }

    const info = await fetchConsumetJson<ConsumetInfoResponse>(
      `/anime/animeunity/info/${encodeURIComponent(match.id)}`,
      signal,
    );

    const targetEp = info.episodes?.find((ep) => ep.number === episode);
    if (!targetEp?.id) {
      return null;
    }

    const watch = await fetchConsumetJson<ConsumetWatchResponse>(
      `/anime/animeunity/watch/${encodeURIComponent(targetEp.id)}`,
      signal,
    );

    const sources = (watch.sources || [])
      .filter((s): s is { url: string; quality?: string; isM3U8?: boolean } => Boolean(s.url))
      .map((s) => {
        const isM3U8 = Boolean(s.isM3U8 || s.url.includes('.m3u8'));
        return {
          url: s.url,
          quality: s.quality || 'Auto',
          isM3U8,
          proxiedUrl: isM3U8 ? buildProxiedStreamUrl(s.url) : `/api/proxy/segment?url=${encodeURIComponent(s.url)}`,
        };
      });

    if (sources.length === 0) {
      return null;
    }

    const subtitles: SubtitleTrack[] = (watch.subtitles || [])
      .filter((sub): sub is { url: string; lang?: string } => Boolean(sub.url))
      .map((sub) => ({
        url: buildProxiedStreamUrl(sub.url),
        lang: sub.lang || 'en',
        label: sub.lang || 'English',
        isDefault: sub.lang?.toLowerCase().includes('id'),
      }));

    return {
      sources,
      subtitles,
      downloadUrl: watch.download || null,
    };
  },
};
