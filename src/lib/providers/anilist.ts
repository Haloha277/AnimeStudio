import type { Anime, AnimeStatus } from '../../types/anime';
import { getCachedMetadata, setCachedMetadata } from '../cache/idb';
import { stripHtml } from '../utils';
import {
  fetchAnimeByIdJikan,
  fetchSeasonNowJikan,
  fetchTrendingJikan,
  searchAnimeJikan,
} from './jikan';

interface AniListMediaRaw {
  id: number;
  idMal?: number | null;
  title: {
    romaji: string;
    english: string | null;
    native: string | null;
  };
  coverImage: {
    extraLarge?: string | null;
    large?: string | null;
  };
  bannerImage?: string | null;
  description?: string | null;
  episodes?: number | null;
  nextAiringEpisode?: {
    episode: number;
    airingAt: number;
  } | null;
  averageScore?: number | null;
  genres?: string[];
  status?: string | null;
  seasonYear?: number | null;
  season?: string | null;
  format?: string | null;
  duration?: number | null;
}

interface AniListPageResponse {
  data?: {
    Page?: {
      media?: AniListMediaRaw[];
    };
  };
  errors?: Array<{ message: string }>;
}

interface AniListSingleResponse {
  data?: {
    Media?: AniListMediaRaw;
  };
  errors?: Array<{ message: string }>;
}

const MEDIA_FIELDS = `
  id
  idMal
  title {
    romaji
    english
    native
  }
  coverImage {
    extraLarge
    large
  }
  bannerImage
  description(asHtml: false)
  episodes
  nextAiringEpisode {
    episode
    airingAt
  }
  averageScore
  genres
  status
  seasonYear
  season
  format
  duration
`;

function mapAniListStatus(raw?: string | null): AnimeStatus {
  switch (raw) {
    case 'RELEASING':
    case 'FINISHED':
    case 'NOT_YET_RELEASED':
    case 'CANCELLED':
    case 'HIATUS':
      return raw;
    default:
      return 'UNKNOWN';
  }
}

function mapAniListMedia(item: AniListMediaRaw): Anime {
  return {
    id: item.id,
    malId: item.idMal ?? null,
    title: {
      romaji: item.title.romaji,
      english: item.title.english ?? null,
      native: item.title.native ?? null,
    },
    coverImage: item.coverImage.extraLarge || item.coverImage.large || '',
    bannerImage: item.bannerImage ?? null,
    description: stripHtml(item.description),
    episodes: item.episodes ?? null,
    nextAiringEpisode: item.nextAiringEpisode ?? null,
    averageScore: item.averageScore ?? null,
    genres: item.genres || [],
    status: mapAniListStatus(item.status),
    seasonYear: item.seasonYear ?? null,
    season: item.season ?? null,
    format: item.format ?? null,
    duration: item.duration ?? null,
    sourceProvider: 'anilist',
  };
}

async function queryAniList<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('/api/metadata/anilist', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`AniList HTTP ${res.status}`);
    }
    const json = (await res.json()) as T & { errors?: Array<{ message: string }> };
    if (json.errors && json.errors.length > 0) {
      throw new Error(json.errors[0].message);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

export const ANIME_GENRES = [
  'Semua',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
] as const;

export async function fetchTrendingAnime(genre = 'Semua'): Promise<{
  items: Anime[];
  provider: 'anilist' | 'jikan';
}> {
  const cacheKey = `trending:${genre}`;
  const cached = await getCachedMetadata<Anime[]>(cacheKey);
  if (cached && cached.length > 0) {
    return { items: cached, provider: cached[0].sourceProvider };
  }

  try {
    const hasGenre = genre && genre !== 'Semua';
    const gql = `
      query ($page: Int, $perPage: Int, $genre: String) {
        Page(page: $page, perPage: $perPage) {
          media(
            type: ANIME
            sort: TRENDING_DESC
            isAdult: false
            ${hasGenre ? 'genre: $genre' : ''}
          ) {
            ${MEDIA_FIELDS}
          }
        }
      }
    `;
    const res = await queryAniList<AniListPageResponse>(gql, {
      page: 1,
      perPage: 20,
      ...(hasGenre ? { genre } : {}),
    });
    const list = (res.data?.Page?.media || []).map(mapAniListMedia);
    if (list.length > 0) {
      await setCachedMetadata(cacheKey, list);
      return { items: list, provider: 'anilist' };
    }
    throw new Error('AniList returned empty trending list');
  } catch (err) {
    console.warn('[AniList] Trending failed, falling back to Jikan:', err);
    const fallback = await fetchTrendingJikan();
    const filtered =
      genre && genre !== 'Semua'
        ? fallback.filter((a) =>
            a.genres.some((g) => g.toLowerCase() === genre.toLowerCase()),
          )
        : fallback;
    if (filtered.length > 0) {
      await setCachedMetadata(cacheKey, filtered);
    }
    return { items: filtered, provider: 'jikan' };
  }
}

export async function fetchLatestEpisodesAnime(): Promise<{
  items: Anime[];
  provider: 'anilist' | 'jikan';
}> {
  const cacheKey = 'latest-releasing';
  const cached = await getCachedMetadata<Anime[]>(cacheKey);
  if (cached && cached.length > 0) {
    return { items: cached, provider: cached[0].sourceProvider };
  }

  try {
    const gql = `
      query ($page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
          media(
            type: ANIME
            status: RELEASING
            sort: UPDATED_AT_DESC
            isAdult: false
            popularity_greater: 1500
          ) {
            ${MEDIA_FIELDS}
          }
        }
      }
    `;
    const res = await queryAniList<AniListPageResponse>(gql, {
      page: 1,
      perPage: 20,
    });
    const list = (res.data?.Page?.media || []).map(mapAniListMedia);
    if (list.length > 0) {
      await setCachedMetadata(cacheKey, list);
      return { items: list, provider: 'anilist' };
    }
    throw new Error('AniList returned empty latest list');
  } catch (err) {
    console.warn('[AniList] Latest failed, falling back to Jikan:', err);
    const fallback = await fetchSeasonNowJikan();
    if (fallback.length > 0) {
      await setCachedMetadata(cacheKey, fallback);
    }
    return { items: fallback, provider: 'jikan' };
  }
}

export async function searchAnime(
  query: string,
  genre = 'Semua',
  status = 'ALL',
): Promise<{
  items: Anime[];
  provider: 'anilist' | 'jikan';
}> {
  const normalizedQuery = query.trim();
  const cacheKey = `search:${normalizedQuery.toLowerCase()}:${genre}:${status}`;
  const cached = await getCachedMetadata<Anime[]>(cacheKey);
  if (cached) {
    return { items: cached, provider: cached[0]?.sourceProvider || 'anilist' };
  }

  try {
    const hasQuery = normalizedQuery.length > 0;
    const hasGenre = genre && genre !== 'Semua';
    const hasStatus = status && status !== 'ALL';

    const gql = `
      query ($search: String, $genre: String, $status: MediaStatus, $page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
          media(
            type: ANIME
            isAdult: false
            sort: ${hasQuery ? 'SEARCH_MATCH' : 'POPULARITY_DESC'}
            ${hasQuery ? 'search: $search' : ''}
            ${hasGenre ? 'genre: $genre' : ''}
            ${hasStatus ? 'status: $status' : ''}
          ) {
            ${MEDIA_FIELDS}
          }
        }
      }
    `;

    const res = await queryAniList<AniListPageResponse>(gql, {
      page: 1,
      perPage: 24,
      ...(hasQuery ? { search: normalizedQuery } : {}),
      ...(hasGenre ? { genre } : {}),
      ...(hasStatus ? { status } : {}),
    });

    const list = (res.data?.Page?.media || []).map(mapAniListMedia);
    await setCachedMetadata(cacheKey, list);
    return { items: list, provider: 'anilist' };
  } catch (err) {
    console.warn('[AniList] Search failed, falling back to Jikan:', err);
    const fallback = await searchAnimeJikan(normalizedQuery || 'anime', genre);
    return { items: fallback, provider: 'jikan' };
  }
}

export async function fetchAnimeById(id: number): Promise<Anime | null> {
  const cacheKey = `detail:${id}`;
  const cached = await getCachedMetadata<Anime>(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const gql = `
      query ($id: Int) {
        Media(id: $id, type: ANIME) {
          ${MEDIA_FIELDS}
        }
      }
    `;
    const res = await queryAniList<AniListSingleResponse>(gql, { id });
    if (res.data?.Media) {
      const mapped = mapAniListMedia(res.data.Media);
      await setCachedMetadata(cacheKey, mapped);
      return mapped;
    }
    throw new Error('AniList media not found');
  } catch (err) {
    console.warn('[AniList] Detail failed, falling back to Jikan:', err);
    const fallback = await fetchAnimeByIdJikan(id);
    if (fallback) {
      await setCachedMetadata(cacheKey, fallback);
    }
    return fallback;
  }
}
