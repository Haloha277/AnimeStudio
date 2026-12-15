import type { StreamProviderAdapter } from './anipy';
import { buildProxiedStreamUrl } from '../utils';

interface KumanimeSearchResponse {
  results?: Array<{
    slug?: string;
    id?: string;
    title?: string;
  }>;
}

interface KumanimeEpisodeResponse {
  streams?: Array<{
    url?: string;
    quality?: string;
  }>;
  download?: string;
}

async function fetchKumanimeJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(
    `/api/proxy/json?provider=kumanime&path=${encodeURIComponent(path)}`,
    { signal },
  );
  if (!res.ok) {
    throw new Error(`Kumanime HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const kumanimeProvider: StreamProviderAdapter = {
  name: 'kumanime',
  label: 'Kumanime Sub ID (Server 4)',
  priority: 4,
  subtitleLang: 'Indonesia',
  async fetchStream(animeTitle: string, episode: number, signal: AbortSignal) {
    const search = await fetchKumanimeJson<KumanimeSearchResponse>(
      `/api/search?q=${encodeURIComponent(animeTitle)}`,
      signal,
    );

    const first = search.results?.[0];
    const slug = first?.slug || first?.id;
    if (!slug) {
      return null;
    }

    const epRes = await fetchKumanimeJson<KumanimeEpisodeResponse>(
      `/api/anime/${encodeURIComponent(slug)}/episode/${episode}`,
      signal,
    );

    const sources = (epRes.streams || [])
      .filter((s): s is { url: string; quality?: string } => Boolean(s.url))
      .map((s) => {
        const isM3U8 = s.url.includes('.m3u8');
        return {
          url: s.url,
          quality: s.quality || 'Sub Indo',
          isM3U8,
          proxiedUrl: isM3U8 ? buildProxiedStreamUrl(s.url) : `/api/proxy/segment?url=${encodeURIComponent(s.url)}`,
        };
      });

    if (sources.length === 0) {
      return null;
    }

    return {
      sources,
      subtitles: [],
      downloadUrl: epRes.download || null,
    };
  },
};
