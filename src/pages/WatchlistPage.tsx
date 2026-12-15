import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Play, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../store/useAppStore';
import { formatScore, formatStatusLabel } from '../lib/utils';
import { EmptyState } from '../components/EmptyState';

export function WatchlistPage() {
  const navigate = useNavigate();
  const watchlist = useAppStore((s) => s.watchlist);
  const removeFromWatchlist = useAppStore((s) => s.removeFromWatchlist);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#F5F5F7]">
          Watchlist Saya
        </h1>
        <p className="text-sm text-[#A1A1A6]">
          Daftar anime yang Anda simpan di perangkat ini ({watchlist.length} judul).
        </p>
      </div>

      {watchlist.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="w-6 h-6" />}
          title="Watchlist Masih Kosong"
          description="Simpan anime favorit Anda agar mudah ditemukan dan ditonton kapan saja."
          actionLabel="Jelajahi Anime"
          onAction={() => navigate('/')}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
          {watchlist.map((item) => {
            const statusInfo = formatStatusLabel(item.status);
            return (
              <div
                key={item.animeId}
                className="group relative flex flex-col gap-2.5 rounded-[12px]"
              >
                <Link
                  to={`/anime/${item.animeId}`}
                  className="relative aspect-[2/3] w-full overflow-hidden rounded-[12px] bg-[#1A1A1D] border border-white/[0.07]"
                >
                  {item.coverImage && (
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1 px-2 py-1 rounded-[8px] bg-[#0A0A0B]/80 backdrop-blur-md text-xs font-mono tabular-nums text-[#F5F5F7]">
                    <Star className="w-3 h-3 text-[#FF9F0A] fill-[#FF9F0A]" />
                    <span>{formatScore(item.averageScore)}</span>
                  </div>

                  <button
                    type="button"
                    aria-label={`Hapus ${item.title} dari Watchlist`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeFromWatchlist(item.animeId);
                      toast.info(`"${item.title}" dihapus dari Watchlist`);
                    }}
                    className="absolute top-2.5 right-2.5 w-9 h-9 rounded-[8px] bg-[#0A0A0B]/80 backdrop-blur-md flex items-center justify-center text-[#A1A1A6] hover:text-[#FF453A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B]/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-3">
                    <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[10px] bg-[#7C5CFF] text-[#F5F5F7] text-xs font-semibold">
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Tonton</span>
                    </div>
                  </div>
                </Link>

                <div className="space-y-1 px-0.5">
                  <Link
                    to={`/anime/${item.animeId}`}
                    className="text-sm font-semibold text-[#F5F5F7] line-clamp-2 hover:text-[#7C5CFF] transition-colors"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-[#A1A1A6] tabular-nums">
                    {statusInfo.label} · {item.episodes ? `${item.episodes} Ep` : 'Serial'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
