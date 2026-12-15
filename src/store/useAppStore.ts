import { create } from 'zustand';
import type {
  Anime,
  EpisodeProgressMap,
  HistoryEntry,
  ProviderHealth,
  WatchlistItem,
} from '../types/anime';
import { getDisplayTitle } from '../lib/utils';

const WATCHLIST_KEY = 'animestudio:watchlist:v1';
const HISTORY_KEY = 'animestudio:history:v1';
const PROGRESS_KEY = 'animestudio:progress:v1';
const PREFS_KEY = 'animestudio:prefs:v1';

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota exceeded
  }
}

interface StoredPrefs {
  subtitleEnabled: boolean;
  preferredProvider: string | null;
}

interface AppState {
  // Persisted user state (localStorage, schema ready for future userId auth)
  watchlist: WatchlistItem[];
  history: HistoryEntry[];
  episodeProgress: Record<number, EpisodeProgressMap>;
  subtitleEnabled: boolean;
  preferredProvider: string | null;

  // Ephemeral UI state
  sidebarCollapsed: boolean;
  providerStatuses: ProviderHealth[];
  healthDialogOpen: boolean;

  // Actions
  isInWatchlist: (animeId: number) => boolean;
  toggleWatchlist: (anime: Anime) => boolean;
  removeFromWatchlist: (animeId: number) => void;

  recordProgress: (params: {
    anime: Anime;
    episode: number;
    currentTime: number;
    duration: number;
  }) => void;
  getEpisodeResumeTime: (animeId: number, episode: number) => number;
  clearHistory: () => void;

  setSubtitleEnabled: (enabled: boolean) => void;
  setPreferredProvider: (provider: string | null) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setProviderStatuses: (statuses: ProviderHealth[]) => void;
  setHealthDialogOpen: (open: boolean) => void;
}

const initialPrefs = readStorage<StoredPrefs>(PREFS_KEY, {
  subtitleEnabled: true,
  preferredProvider: null,
});

export const useAppStore = create<AppState>((set, get) => ({
  watchlist: readStorage<WatchlistItem[]>(WATCHLIST_KEY, []),
  history: readStorage<HistoryEntry[]>(HISTORY_KEY, []),
  episodeProgress: readStorage<Record<number, EpisodeProgressMap>>(PROGRESS_KEY, {}),
  subtitleEnabled: initialPrefs.subtitleEnabled,
  preferredProvider: initialPrefs.preferredProvider,

  sidebarCollapsed: false,
  providerStatuses: [],
  healthDialogOpen: false,

  isInWatchlist: (animeId: number) =>
    get().watchlist.some((item) => item.animeId === animeId),

  toggleWatchlist: (anime: Anime) => {
    const current = get().watchlist;
    const exists = current.some((item) => item.animeId === anime.id);
    const next = exists
      ? current.filter((item) => item.animeId !== anime.id)
      : [
          {
            userId: null,
            animeId: anime.id,
            title: getDisplayTitle(anime),
            coverImage: anime.coverImage,
            averageScore: anime.averageScore,
            episodes: anime.episodes,
            status: anime.status,
            addedAt: Date.now(),
          },
          ...current,
        ];
    writeStorage(WATCHLIST_KEY, next);
    set({ watchlist: next });
    return !exists;
  },

  removeFromWatchlist: (animeId: number) => {
    const next = get().watchlist.filter((item) => item.animeId !== animeId);
    writeStorage(WATCHLIST_KEY, next);
    set({ watchlist: next });
  },

  recordProgress: ({ anime, episode, currentTime, duration }) => {
    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const safeTime = Number.isFinite(currentTime) && currentTime >= 0 ? currentTime : 0;
    const completed = safeDuration > 0 && safeTime / safeDuration >= 0.88;
    const now = Date.now();

    const prevMap = get().episodeProgress;
    const animeMap = prevMap[anime.id] || {};
    const nextMap: Record<number, EpisodeProgressMap> = {
      ...prevMap,
      [anime.id]: {
        ...animeMap,
        [episode]: {
          currentTime: safeTime,
          duration: safeDuration,
          completed: completed || Boolean(animeMap[episode]?.completed),
          updatedAt: now,
        },
      },
    };

    const existingHistory = get().history.filter((h) => h.animeId !== anime.id);
    const newEntry: HistoryEntry = {
      userId: null,
      animeId: anime.id,
      episode,
      currentTime: safeTime,
      duration: safeDuration,
      completed,
      title: getDisplayTitle(anime),
      coverImage: anime.coverImage,
      updatedAt: now,
    };
    const nextHistory = [newEntry, ...existingHistory].slice(0, 50);

    writeStorage(PROGRESS_KEY, nextMap);
    writeStorage(HISTORY_KEY, nextHistory);
    set({ episodeProgress: nextMap, history: nextHistory });
  },

  getEpisodeResumeTime: (animeId: number, episode: number) => {
    const entry = get().episodeProgress[animeId]?.[episode];
    if (!entry) return 0;
    if (entry.completed && entry.duration > 0 && entry.currentTime / entry.duration > 0.95) {
      return 0;
    }
    return entry.currentTime;
  },

  clearHistory: () => {
    writeStorage(HISTORY_KEY, []);
    writeStorage(PROGRESS_KEY, {});
    set({ history: [], episodeProgress: {} });
  },

  setSubtitleEnabled: (enabled: boolean) => {
    const next = { subtitleEnabled: enabled, preferredProvider: get().preferredProvider };
    writeStorage(PREFS_KEY, next);
    set({ subtitleEnabled: enabled });
  },

  setPreferredProvider: (provider: string | null) => {
    const next = { subtitleEnabled: get().subtitleEnabled, preferredProvider: provider };
    writeStorage(PREFS_KEY, next);
    set({ preferredProvider: provider });
  },

  setSidebarCollapsed: (collapsed: boolean) => set({ sidebarCollapsed: collapsed }),
  setProviderStatuses: (statuses: ProviderHealth[]) => set({ providerStatuses: statuses }),
  setHealthDialogOpen: (open: boolean) => set({ healthDialogOpen: open }),
}));
