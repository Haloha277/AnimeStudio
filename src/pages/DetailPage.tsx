import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, BookmarkCheck, Film, Play, Star } from 'lucide-react';
import { toast } from 'sonner';
import { fetchAnimeById } from '../lib/providers/anilist';
import { formatScore, formatStatusLabel, getDisplayTitle } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { EpisodeList } from '../components/EpisodeList';
import { DetailPageSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { Button } from '../components/ui/button';

export function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const animeId = Number(id);
  const [imgError, setImgError] = useState(false);

  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const inWatchlist = useAppStore((s) => s.isInWatchlist(animeId));
  const lastHistory = useAppStore((s) =>
    s.history.find((item) => item.animeId === animeId),
  );

  const detailQuery = useQuery({
    queryKey: ['anime', 'detail', animeId],
    queryFn: () => fetchAnimeById(animeId),
    enabled: Number.isFinite(animeId) && animeId > 0,
    staleTime: 5 * 60 * 1000,
  });

  if (detailQuery.isLoading) {
    return <DetailPageSkeleton />;
  }

  const anime = detailQuery.data;
  if (!anime) {
    return (
      <EmptyState
        icon={<Film className="w-6 h-6" />}
        title="Anime Tidak Ditemukan"
        description="Data metadata untuk ID anime ini tidak tersedia di AniList maupun Jikan."
        actionLabel="Kembali ke Beranda"
        onAction={() => window.history.back()}
      />
    );
  }

  const title = getDisplayTitle(anime);
  const statusInfo = formatStatusLabel(anime.status);
  const totalEpisodes =
    anime.episodes ||
    (anime.nextAiringEpisode ? Math.max(1, anime.nextAiringEpisode.episode - 1) : 12);
  const resumeEp = lastHistory?.episode || 1;

  return (
    <div className="space-y-10">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1A6] hover:text-[#F5F5F7] transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </Link>

        {/* Hero Banner */}
        <div className="relative h-48 sm:h-64 md:h-72 w-full overflow-hidden rounded-[20px] border border-white/[0.08] bg-[#121214]">
          {(anime.bannerImage || anime.coverImage) && (
            <img
              src={anime.bannerImage || anime.coverImage}
              alt={title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-50"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-[#0A0A0B]/45 to-transparent" />
        </div>
      </div>

      {/* Poster + Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 md:gap-8 -mt-20 md:-mt-24 relative z-10 px-2 md:px-6">
        <div className="w-40 md:w-full aspect-[2/3] rounded-[16px] overflow-hidden border border-white/12 bg-[#1A1A1D] shadow-2xl mx-auto md:mx-0">
          {!imgError && anime.coverImage ? (
            <img
              src={anime.coverImage}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center p-4 text-center">
              <Film className="w-10 h-10 text-[#6E6E73]" />
            </div>
          )}
        </div>

        <div className="space-y-5 pt-2 md:pt-14">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F5F7]">
              {title}
            </h1>
            {anime.title.native && (
              <p className="text-sm text-[#A1A1A6]">{anime.title.native}</p>
            )}
          </div>

          {/* Unboxed Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[#A1A1A6] tabular-nums">
            <span className="inline-flex items-center gap-1 font-mono text-[#F5F5F7]">
              <Star className="w-4 h-4 text-[#FF9F0A] fill-[#FF9F0A]" />
              {formatScore(anime.averageScore)}
            </span>
            <span aria-hidden="true" className="text-[#6E6E73]">
              ·
            </span>
            <span
              className={
                statusInfo.tone === 'success'
                  ? 'text-[#30D158] font-medium'
                  : statusInfo.tone === 'warning'
                    ? 'text-[#FF9F0A] font-medium'
                    : 'text-[#F5F5F7]'
              }
            >
              {statusInfo.label}
            </span>
            <span aria-hidden="true" className="text-[#6E6E73]">
              ·
            </span>
            <span>{anime.episodes ? `${anime.episodes} Episode` : `${totalEpisodes}+ Episode`}</span>
            {anime.duration && (
              <>
                <span aria-hidden="true" className="text-[#6E6E73]">
                  ·
                </span>
                <span>{anime.duration} mnt/ep</span>
              </>
            )}
            {anime.seasonYear && (
              <>
                <span aria-hidden="true" className="text-[#6E6E73]">
                  ·
                </span>
                <span>{anime.seasonYear}</span>
              </>
            )}
          </div>

          {/* Unboxed Genres */}
          {anime.genres.length > 0 && (
            <div className="text-xs text-[#A1A1A6]">
              <span className="text-[#6E6E73] mr-2">Genre:</span>
              <span>{anime.genres.join(' · ')}</span>
            </div>
          )}

          <p className="text-sm md:text-[15px] text-[#A1A1A6] leading-relaxed max-w-3xl whitespace-pre-line">
            {anime.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={`/watch/${anime.id}/${resumeEp}`}
              className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-[12px] bg-[#7C5CFF] hover:bg-[#6B4AEF] text-sm font-semibold text-[#F5F5F7] transition-all duration-200 hover:-translate-y-[1px] shadow-lg shadow-[#7C5CFF]/25"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {lastHistory ? `Lanjutkan Ep ${resumeEp}` : 'Tonton Episode 1'}
              </span>
            </Link>

            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                const added = toggleWatchlist(anime);
                toast[added ? 'success' : 'info'](
                  added
                    ? `"${title}" disimpan ke Watchlist`
                    : `"${title}" dihapus dari Watchlist`,
                );
              }}
            >
              {inWatchlist ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-[#7C5CFF]" />
                  <span>Di Watchlist</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  <span>Tambah Watchlist</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Episode Grid */}
      <section className="pt-2">
        <EpisodeList animeId={anime.id} totalEpisodes={totalEpisodes} />
      </section>
    </div>
  );
}
