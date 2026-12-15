import type { Anime, AnimeStatus } from '../../types/anime';
import { stripHtml } from '../utils';

interface JikanAnimeRaw {
  mal_id: number;
  title: string;
  title_english?: string | null;
  title_japanese?: string | null;
  images?: {
    jpg?: {
      large_image_url?: string;
      image_url?: string;
    };
  };
  synopsis?: string | null;
  episodes?: number | null;
  score?: number | null;
  genres?: Array<{ name: string }>;
  status?: string | null;
  year?: number | null;
  season?: string | null;
  type?: string | null;
  duration?: string | null;
}

interface JikanListResponse {
  data?: JikanAnimeRaw[];
}

interface JikanSingleResponse {
  data?: JikanAnimeRaw;
}

function mapJikanStatus(raw?: string | null): AnimeStatus {
  if (!raw) return 'UNKNOWN';
  const normalized = raw.toLowerCase();
  if (normalized.includes('currently airing')) return 'RELEASING';
  if (normalized.includes('finished airing')) return 'FINISHED';
  if (normalized.includes('not yet aired')) return 'NOT_YET_RELEASED';
  return 'UNKNOWN';
}

function parseJikanDuration(raw?: string | null): number | null {
  if (!raw) return null;
  const match = raw.match(/(\d+)\s*min/);
  return match ? Number(match[1]) : null;
}

function mapJikanAnime(item: JikanAnimeRaw): Anime {
  return {
    id: item.mal_id,
    malId: item.mal_id,
    title: {
      romaji: item.title,
      english: item.title_english ?? null,
      native: item.title_japanese ?? null,
    },
    coverImage:
      item.images?.jpg?.large_image_url ||
      item.images?.jpg?.image_url ||
      '',
    bannerImage: null,
    description: stripHtml(item.synopsis),
    episodes: item.episodes ?? null,
    nextAiringEpisode: null,
    averageScore: item.score ? Math.round(item.score * 10) : null,
    genres: (item.genres || []).map((g) => g.name),
    status: mapJikanStatus(item.status),
    seasonYear: item.year ?? null,
    season: item.season ?? null,
    format: item.type ?? null,
    duration: parseJikanDuration(item.duration),
    sourceProvider: 'jikan',
  };
}

async function fetchJikan<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const searchParams = new URLSearchParams({ endpoint, ...params });
    const res = await fetch(`/api/metadata/jikan?${searchParams.toString()}`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Jikan HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchAnimeJikan(query: string, genre?: string): Promise<Anime[]> {
  try {
    const params: Record<string, string> = {
      q: query,
      limit: '20',
      sfw: 'true',
    };
    if (genre && genre !== 'Semua') {
      params.order_by = 'popularity';
    }
    const json = await fetchJikan<JikanListResponse>('/anime', params);
    const list = (json.data || []).map(mapJikanAnime);
    if (genre && genre !== 'Semua') {
      return list.filter((item) =>
        item.genres.some((g) => g.toLowerCase() === genre.toLowerCase()),
      );
    }
    return list;
  } catch (err) {
    console.warn('[Jikan] Search fallback failed:', err);
    return [];
  }
}

export async function fetchTrendingJikan(): Promise<Anime[]> {
  try {
    const json = await fetchJikan<JikanListResponse>('/top/anime', {
      filter: 'bypopularity',
      limit: '20',
      sfw: 'true',
    });
    return (json.data || []).map(mapJikanAnime);
  } catch (err) {
    console.warn('[Jikan] Trending fallback failed:', err);
    return [];
  }
}

export async function fetchSeasonNowJikan(): Promise<Anime[]> {
  try {
    const json = await fetchJikan<JikanListResponse>('/seasons/now', {
      limit: '20',
      sfw: 'true',
    });
    return (json.data || []).map(mapJikanAnime);
  } catch (err) {
    console.warn('[Jikan] Season now fallback failed:', err);
    return [];
  }
}

export async function fetchAnimeByIdJikan(id: number): Promise<Anime | null> {
  try {
    const json = await fetchJikan<JikanSingleResponse>(`/anime/${id}`);
    return json.data ? mapJikanAnime(json.data) : null;
  } catch (err) {
    console.warn('[Jikan] Detail fallback failed:', err);
    return null;
  }
}
