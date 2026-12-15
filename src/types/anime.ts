export type AnimeStatus = 'RELEASING' | 'FINISHED' | 'NOT_YET_RELEASED' | 'CANCELLED' | 'HIATUS' | 'UNKNOWN';

export type MetadataSource = 'anilist' | 'jikan';

export interface AnimeTitle {
  romaji: string;
  english: string | null;
  native: string | null;
}

export interface Anime {
  id: number;
  malId?: number | null;
  title: AnimeTitle;
  coverImage: string;
  bannerImage: string | null;
  description: string;
  episodes: number | null;
  nextAiringEpisode?: {
    episode: number;
    airingAt: number;
  } | null;
  averageScore: number | null;
  genres: string[];
  status: AnimeStatus;
  seasonYear: number | null;
  season: string | null;
  format: string | null;
  duration: number | null;
  sourceProvider: MetadataSource;
}

export interface StreamSource {
  url: string;
  quality: string;
  isM3U8: boolean;
  proxiedUrl?: string;
}

export interface SubtitleTrack {
  url: string;
  lang: string;
  label: string;
  isDefault?: boolean;
}

export interface StreamResolutionResult {
  provider: string;
  sources: StreamSource[];
  subtitles: SubtitleTrack[];
  downloadUrl: string | null;
  triedProviders: ProviderAttemptLog[];
}

export interface ProviderAttemptLog {
  provider: string;
  success: boolean;
  durationMs: number;
  error?: string;
}

export interface ProviderHealth {
  name: string;
  baseUrl: string;
  priority: number;
  subtitleLang: string;
  healthy: boolean;
  statusCode: number;
  latencyMs: number;
  checkedAt: number;
  error: string | null;
}

export interface WatchlistItem {
  userId?: string | null;
  animeId: number;
  title: string;
  coverImage: string;
  averageScore: number | null;
  episodes: number | null;
  status: AnimeStatus;
  addedAt: number;
}

export interface HistoryEntry {
  userId?: string | null;
  animeId: number;
  episode: number;
  currentTime: number;
  duration: number;
  completed: boolean;
  title: string;
  coverImage: string;
  updatedAt: number;
}

export interface EpisodeProgressMap {
  [episode: number]: {
    currentTime: number;
    duration: number;
    completed: boolean;
    updatedAt: number;
  };
}
