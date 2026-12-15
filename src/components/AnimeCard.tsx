import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Film, Play, Star } from 'lucide-react';
import { toast } from 'sonner';
import type { Anime } from '../types/anime';
import { formatScore, formatStatusLabel, getDisplayTitle } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

interface AnimeCardProps {
  anime: Anime;
}

export function AnimeCard({ anime }: AnimeCardProps) {
  const [imgError, setImgError] = useState(false);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const inWatchlist = useAppStore((s) => s.isInWatchlist(anime.id));

  const title = getDisplayTitle(anime);
  const scoreLabel = formatScore(anime.averageScore);
  const statusInfo = formatStatusLabel(anime.status);

  const handleBookmark = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleWatchlist(anime);
    if (added) {
      toast.success(`"${title}" ditambahkan ke Watchlist`);
    } else {
      toast.info(`"${title}" dihapus dari Watchlist`);
    }
  };

  return (
    <Link
      to={`/anime/${anime.id}`}
      className="group relative flex flex-col gap-2.5 rounded-[12px] transition-transform duration-200 ease-out hover:-translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0B]"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[12px] bg-[#1A1A1D] border border-white/[0.07]">
        {!imgError && anime.coverImage ? (
          <img
            src={anime.coverImage}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#1A1A1D] to-[#121214]">
            <Film className="w-8 h-8 text-[#6E6E73] mb-2" />
            <span className="text-xs text-[#A1A1A6] line-clamp-2">{title}</span>
          </div>
        )}

        {/* Top-left numeric score indicator (unboxed, clean scrim) */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1 px-2 py-1 rounded-[8px] bg-[#0A0A0B]/80 backdrop-blur-md text-xs font-mono tabular-nums text-[#F5F5F7]">
          <Star className="w-3 h-3 text-[#FF9F0A] fill-[#FF9F0A]" />
          <span>{scoreLabel}</span>
        </div>

        {/* Top-right quick watchlist toggle */}
        <button
          type="button"
          onClick={handleBookmark}
          aria-label={inWatchlist ? `Hapus ${title} dari Watchlist` : `Simpan ${title} ke Watchlist`}
          className="absolute top-2.5 right-2.5 w-9 h-9 rounded-[8px] bg-[#0A0A0B]/75 backdrop-blur-md flex items-center justify-center text-[#F5F5F7] opacity-90 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-150 hover:bg-[#7C5CFF] cursor-pointer"
        >
          {inWatchlist ? (
            <BookmarkCheck className="w-4 h-4 text-[#7C5CFF] group-hover:text-[#F5F5F7]" />
          ) : (
            <Bookmark className="w-4 h-4" />
          )}
        </button>

        {/* Bottom hover overlay "Tonton" */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/90 via-[#0A0A0B]/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-3">
          <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[10px] bg-[#7C5CFF] text-[#F5F5F7] text-xs font-semibold shadow-lg shadow-[#7C5CFF]/30">
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Tonton</span>
          </div>
        </div>
      </div>

      {/* Card text block: leading with title + unboxed quiet metadata */}
      <div className="space-y-1 px-0.5">
        <h3 className="text-sm font-semibold text-[#F5F5F7] leading-snug line-clamp-2 group-hover:text-[#7C5CFF] transition-colors duration-150">
          {title}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-[#A1A1A6] tabular-nums truncate">
          <span
            className={
              statusInfo.tone === 'success'
                ? 'text-[#30D158]'
                : statusInfo.tone === 'warning'
                  ? 'text-[#FF9F0A]'
                  : 'text-[#A1A1A6]'
            }
          >
            {statusInfo.label}
          </span>
          <span aria-hidden="true" className="text-[#6E6E73]">
            ·
          </span>
          <span>
            {anime.episodes ? `${anime.episodes} Ep` : anime.nextAiringEpisode ? `Ep ${anime.nextAiringEpisode.episode - 1}+` : 'Serial'}
          </span>
        </div>
      </div>
    </Link>
  );
}
