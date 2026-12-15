import type { StreamSource, SubtitleTrack } from '../../types/anime';
import { buildProxiedStreamUrl } from '../utils';

export interface ProviderStreamPayload {
  sources: StreamSource[];
  subtitles: SubtitleTrack[];
  downloadUrl: string | null;
}

export interface StreamProviderAdapter {
  name: string;
  label: string;
  priority: number;
  subtitleLang: string;
  fetchStream: (
    animeTitle: string,
    episode: number,
    signal: AbortSignal,
  ) => Promise<ProviderStreamPayload | null>;
}

interface AnipySearchItem {
  id?: string;
  slug?: string;
  title?: string;
}

interface AnipyInfoResponse {
  id?: string;
  episodes?: Array<{
    id?: string;
    number?: number;
    episode?: number;
  }>;
}

interface AnipyWatchResponse {
  sources?: Array<{
    url?: string;
    quality?: string;
    isM3U8?: boolean;
  }>;
  subtitles?: Array<{
    url?: string;
    lang?: string;
    label?: string;
  }>;
  download?: string;
}

async function fetchAnipyJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(
    `/api/proxy/json?provider=anipy&path=${encodeURIComponent(path)}`,
    { signal },
  );
  if (!res.ok) {
    throw new Error(`Anipy HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const anipyProvider: StreamProviderAdapter = {
  name: 'anipy',
  label: 'Anipy (Server 1)',
  priority: 1,
  subtitleLang: 'ID / EN',
  async fetchStream(animeTitle: string, episode: number, signal: AbortSignal) {
    // Step 1: GET /anime/search?q={q}
    const searchRes = await fetchAnipyJson<{ results?: AnipySearchItem[] } | AnipySearchItem[]>(
      `/anime/search?q=${encodeURIComponent(animeTitle)}`,
      signal,
    );
    const list = Array.isArray(searchRes) ? searchRes : searchRes.results || [];
    const matched = list[0];
    const animeId = matched?.id || matched?.slug;
    if (!animeId) {
      return null;
    }

    // Step 2: GET /anime/{id}
    const info = await fetchAnipyJson<AnipyInfoResponse>(
      `/anime/${encodeURIComponent(animeId)}`,
      signal,
    );

    const epEntry = info.episodes?.find(
      (item) => item.number === episode || item.episode === episode,
    );
    const episodePath = epEntry?.id
      ? `/anime/${encodeURIComponent(animeId)}/${encodeURIComponent(epEntry.id)}`
      : `/anime/${encodeURIComponent(animeId)}/${episode}`;

    // Step 3: GET /anime/{id}/{ep}
    const watch = await fetchAnipyJson<AnipyWatchResponse>(episodePath, signal);
    const validSources = (watch.sources || [])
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

    if (validSources.length === 0) {
      return null;
    }

    const subtitles: SubtitleTrack[] = (watch.subtitles || [])
      .filter((sub): sub is { url: string; lang?: string; label?: string } => Boolean(sub.url))
      .map((sub) => ({
        url: buildProxiedStreamUrl(sub.url),
        lang: sub.lang || 'id',
        label: sub.label || (sub.lang?.toLowerCase().includes('id') ? 'Indonesia' : sub.lang || 'Subtitle'),
        isDefault: sub.lang?.toLowerCase().includes('id'),
      }));

    return {
      sources: validSources,
      subtitles,
      downloadUrl: watch.download || null,
    };
  },
};
