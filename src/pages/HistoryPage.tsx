import { Link, useNavigate } from 'react-router-dom';
import { Clock, Play, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../store/useAppStore';
import { formatTimestamp } from '../lib/utils';
import { EmptyState } from '../components/EmptyState';
import { Button } from '../components/ui/button';

export function HistoryPage() {
  const navigate = useNavigate();
  const history = useAppStore((s) => s.history);
  const clearHistory = useAppStore((s) => s.clearHistory);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#F5F5F7]">
            Riwayat Tontonan
          </h1>
          <p className="text-sm text-[#A1A1A6]">
            Lanjutkan episode terakhir tepat dari detik terakhir Anda berhenti.
          </p>
        </div>

        {history.length > 0 && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              clearHistory();
              toast.info('Seluruh riwayat tontonan telah dihapus');
            }}
          >
            <Trash2 className="w-4 h-4" />
            <span>Hapus Riwayat</span>
          </Button>
        )}
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title="Belum Ada Riwayat Tontonan"
          description="Episode yang Anda tonton akan otomatis tercatat di sini beserta posisi waktunya."
          actionLabel="Mulai Menonton"
          onAction={() => navigate('/')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {history.map((item) => {
            const pct =
              item.duration > 0
                ? Math.min(100, Math.round((item.currentTime / item.duration) * 100))
                : 0;
            return (
              <Link
                key={`${item.animeId}-${item.episode}`}
                to={`/watch/${item.animeId}/${item.episode}`}
                className="group flex items-center gap-4 p-3.5 rounded-[16px] bg-[#121214] border border-white/[0.07] hover:border-[#7C5CFF]/50 transition-all duration-150 hover:-translate-y-[1px]"
              >
                <div className="w-16 h-24 rounded-[10px] overflow-hidden bg-[#1A1A1D] shrink-0">
                  {item.coverImage && (
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <h2 className="text-sm md:text-base font-semibold text-[#F5F5F7] truncate group-hover:text-[#7C5CFF] transition-colors">
                    {item.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#A1A1A6]">
                    <span>Episode {item.episode}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatTimestamp(item.currentTime)}
                      {item.duration > 0 ? ` / ${formatTimestamp(item.duration)}` : ''}
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-[#1A1A1D] overflow-hidden">
                    <div
                      className="h-full bg-[#7C5CFF]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="w-10 h-10 rounded-[10px] bg-[#7C5CFF]/15 text-[#7C5CFF] flex items-center justify-center shrink-0 group-hover:bg-[#7C5CFF] group-hover:text-[#F5F5F7] transition-colors">
                  <Play className="w-4 h-4 fill-current" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
