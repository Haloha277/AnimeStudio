import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, ChevronRight, Compass, Play, RefreshCw, Star } from 'lucide-react';
import { toast } from 'sonner';
import {
  ANIME_GENRES,
  fetchLatestEpisodesAnime,
  fetchTrendingAnime,
} from '../lib/providers/anilist';
import {
  cn,
  formatScore,
  formatStatusLabel,
  formatTimestamp,
  getDisplayTitle,
} from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { AnimeCard } from '../components/AnimeCard';
import { AnimeGridSkeleton, HeroBannerSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { Button } from '../components/ui/button';

export function HomePage() {
  const [selectedGenre, setSelectedGenre] = useState<string>('Semua');

  const history = useAppStore((s) => s.history);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const isInWatchlist = useAppStore((s) => s.isInWatchlist);

  const trendingQuery = useQuery({
    queryKey: ['anime', 'trending', selectedGenre],
    queryFn: () => fetchTrendingAnime(selectedGenre),
    staleTime: 5 * 60 * 1000,
  });

  const latestQuery = useQuery({
    queryKey: ['anime', 'latest'],
    queryFn: fetchLatestEpisodesAnime,
    staleTime: 5 * 60 * 1000,
  });

  const trendingItems = trendingQuery.data?.items || [];
  const latestItems = latestQuery.data?.items || [];
  const heroAnime = trendingItems[0];
  const heroSaved = heroAnime ? isInWatchlist(heroAnime.id) : false;

  return (
    <div className="space-y-10">
      {/* Featured Trending Hero */}
      {trendingQuery.isLoading ? (
        <HeroBannerSkeleton />
      ) : heroAnime ? (
        <section
          aria-label="Anime unggulan"
          className="relative overflow-hidden rounded-[20px] border border-white/[0.08] bg-[#121214] min-h-[340px] md:min-h-[400px] flex items-end"
        >
          {(heroAnime.bannerImage || heroAnime.coverImage) && (
            <img
              src={heroAnime.bannerImage || heroAnime.coverImage}
              alt={getDisplayTitle(heroAnime)}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B] via-[#0A0A0B]/85 to-[#0A0A0B]/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-transparent" />

          <div className="relative z-10 max-w-2xl p-6 md:p-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1A6] tabular-nums">
              <span className="text-[#7C5CFF] font-semibold">Trending #1</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#F5F5F7] font-mono">
                <Star className="w-3.5 h-3.5 text-[#FF9F0A] fill-[#FF9F0A]" />
                {formatScore(heroAnime.averageScore)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatStatusLabel(heroAnime.status).label}</span>
              {heroAnime.genres.slice(0, 3).map((g) => (
                <span key={g} className="hidden sm:inline">
                  <span aria-hidden="true" className="mr-2">
                    ·
                  </span>
                  {g}
                </span>
              ))}
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
              {getDisplayTitle(heroAnime)}
            </h1>

            <p className="text-sm md:text-[15px] text-[#A1A1A6] line-clamp-3 max-w-xl leading-relaxed">
              {heroAnime.description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={`/watch/${heroAnime.id}/1`}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-[12px] bg-[#7C5CFF] hover:bg-[#6B4AEF] text-sm font-semibold text-[#F5F5F7] transition-all duration-200 hover:-translate-y-[1px] shadow-lg shadow-[#7C5CFF]/25"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tonton Episode 1</span>
              </Link>

              <Link
                to={`/anime/${heroAnime.id}`}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[12px] bg-[#1A1A1D]/90 border border-white/12 hover:bg-[#232327] text-sm font-medium text-[#F5F5F7] transition-all duration-200"
              >
                <span>Detail Anime</span>
              </Link>

              <Button
                variant="outline"
                size="icon"
                className="h-11 w-11"
                aria-label={heroSaved ? 'Hapus dari Watchlist' : 'Simpan ke Watchlist'}
                onClick={() => {
                  const added = toggleWatchlist(heroAnime);
                  toast[added ? 'success' : 'info'](
                    added
                      ? `"${getDisplayTitle(heroAnime)}" ditambahkan ke Watchlist`
                      : `"${getDisplayTitle(heroAnime)}" dihapus dari Watchlist`,
                  );
                }}
              >
                {heroSaved ? (
                  <BookmarkCheck className="w-4 h-4 text-[#7C5CFF]" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Continue Watching (Local History) */}
      {history.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-[#F5F5F7]">Lanjutkan Menonton</h2>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1A6] hover:text-[#F5F5F7] transition-colors"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {history.slice(0, 4).map((item) => {
              const pct =
                item.duration > 0
                  ? Math.min(100, Math.round((item.currentTime / item.duration) * 100))
                  : 0;
              return (
                <Link
                  key={`${item.animeId}-${item.episode}`}
                  to={`/watch/${item.animeId}/${item.episode}`}
                  className="group flex items-center gap-3.5 p-3 rounded-[14px] bg-[#121214] border border-white/[0.07] hover:border-[#7C5CFF]/50 transition-all duration-150 hover:-translate-y-[1px]"
                >
                  <div className="w-14 h-20 rounded-[8px] overflow-hidden bg-[#1A1A1D] shrink-0">
                    {item.coverImage && (
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3 className="text-sm font-semibold text-[#F5F5F7] truncate group-hover:text-[#7C5CFF] transition-colors">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#A1A1A6]">
                      <span>Ep {item.episode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(item.currentTime)}</span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[#1A1A1D] overflow-hidden">
                      <div
                        className="h-full bg-[#7C5CFF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Genre Filter + Trending Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#F5F5F7]">Anime Populer</h2>
            <p className="text-xs text-[#A1A1A6] mt-0.5">
              Sumber metadata: {trendingQuery.data?.provider === 'jikan' ? 'Jikan (Fallback)' : 'AniList GraphQL'}
            </p>
          </div>
          <Link
            to="/search"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1A6] hover:text-[#F5F5F7]"
          >
            <span>Pencarian Lanjutan</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Interactive Genre Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {ANIME_GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setSelectedGenre(genre)}
              className={cn(
                'h-9 px-3.5 rounded-[10px] text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]',
                selectedGenre === genre
                  ? 'bg-[#7C5CFF] text-[#F5F5F7]'
                  : 'bg-[#121214] border border-white/[0.07] text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-[#1A1A1D]',
              )}
            >
              {genre}
            </button>
          ))}
        </div>

        {trendingQuery.isLoading ? (
          <AnimeGridSkeleton count={10} />
        ) : trendingQuery.isError ? (
          <EmptyState
            icon={<RefreshCw className="w-6 h-6" />}
            title="Gagal Memuat Daftar Populer"
            description="Terjadi kendala saat menghubungi AniList dan Jikan."
            actionLabel="Coba Lagi"
            onAction={() => void trendingQuery.refetch()}
          />
        ) : trendingItems.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-6 h-6" />}
            title="Tidak Ada Anime di Genre Ini"
            description="Coba pilih genre lain atau gunakan halaman pencarian."
            actionLabel="Reset Genre"
            onAction={() => setSelectedGenre('Semua')}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {trendingItems.map((anime) => (
              <AnimeCard key={anime.id} anime={anime} />
            ))}
          </div>
        )}
      </section>

      {/* Latest Episodes Airing */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#F5F5F7]">Episode Terbaru (Ongoing)</h2>
            <p className="text-xs text-[#A1A1A6] mt-0.5">
              Serial yang sedang tayang musim ini
            </p>
          </div>
        </div>

        {latestQuery.isLoading ? (
          <AnimeGridSkeleton count={10} />
        ) : latestItems.length === 0 ? (
          <EmptyState
            icon={<RefreshCw className="w-6 h-6" />}
            title="Daftar Rilis Terbaru Kosong"
            description="Tidak dapat memuat anime ongoing saat ini."
            actionLabel="Muat Ulang"
            onAction={() => void latestQuery.refetch()}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {latestItems.map((anime) => (
              <AnimeCard key={anime.id} anime={anime} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
