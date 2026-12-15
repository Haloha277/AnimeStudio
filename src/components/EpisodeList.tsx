import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Play } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

interface EpisodeListProps {
  animeId: number;
  totalEpisodes: number;
  currentEpisode?: number;
}

const PAGE_SIZE = 50;

export function EpisodeList({
  animeId,
  totalEpisodes,
  currentEpisode,
}: EpisodeListProps) {
  const safeTotal = Math.max(1, totalEpisodes);
  const initialRangeIndex = currentEpisode
    ? Math.floor((currentEpisode - 1) / PAGE_SIZE)
    : 0;
  const [rangeIndex, setRangeIndex] = useState(initialRangeIndex);

  const progressMap = useAppStore((s) => s.episodeProgress[animeId]);

  const ranges = useMemo(() => {
    const list: Array<{ start: number; end: number }> = [];
    for (let start = 1; start <= safeTotal; start += PAGE_SIZE) {
      list.push({
        start,
        end: Math.min(start + PAGE_SIZE - 1, safeTotal),
      });
    }
    return list;
  }, [safeTotal]);

  const activeRange = ranges[rangeIndex] || ranges[0];
  const episodes = useMemo(() => {
    const arr: number[] = [];
    for (let ep = activeRange.start; ep <= activeRange.end; ep++) {
      arr.push(ep);
    }
    return arr;
  }, [activeRange]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-lg font-semibold text-[#F5F5F7]">Daftar Episode</h2>
          <span className="text-xs font-mono tabular-nums text-[#A1A1A6]">
            {safeTotal} Episode
          </span>
        </div>

        {ranges.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ranges.map((r, idx) => (
              <button
                key={r.start}
                type="button"
                onClick={() => setRangeIndex(idx)}
                className={cn(
                  'px-3 py-1.5 rounded-[8px] text-xs font-mono tabular-nums transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0',
                  idx === rangeIndex
                    ? 'bg-[#7C5CFF] text-[#F5F5F7] font-medium'
                    : 'bg-[#1A1A1D] text-[#A1A1A6] hover:text-[#F5F5F7]',
                )}
              >
                {r.start}–{r.end}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5">
        {episodes.map((ep) => {
          const epProgress = progressMap?.[ep];
          const isCurrent = currentEpisode === ep;
          const isWatched = Boolean(epProgress?.completed);
          const pct =
            epProgress && epProgress.duration > 0
              ? Math.min(100, Math.round((epProgress.currentTime / epProgress.duration) * 100))
              : 0;

          return (
            <Link
              key={ep}
              to={`/watch/${animeId}/${ep}`}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'relative group flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 rounded-[10px] border text-sm font-mono tabular-nums transition-all duration-150 ease-out overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]',
                isCurrent
                  ? 'bg-[#7C5CFF]/15 border-[#7C5CFF] text-[#F5F5F7] font-semibold shadow-sm shadow-[#7C5CFF]/20'
                  : isWatched
                    ? 'bg-[#121214] border-white/[0.05] text-[#6E6E73] opacity-65 hover:opacity-100 hover:border-white/20 hover:text-[#F5F5F7]'
                    : 'bg-[#1A1A1D] border-white/[0.08] text-[#F5F5F7] hover:border-[#7C5CFF]/60 hover:-translate-y-[1px]',
              )}
            >
              {isCurrent ? (
                <Play className="w-3 h-3 text-[#7C5CFF] fill-current shrink-0" />
              ) : isWatched ? (
                <Check className="w-3 h-3 text-[#30D158] shrink-0" />
              ) : null}
              <span>{ep}</span>

              {pct > 2 && !isCurrent && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 h-[2px] bg-[#7C5CFF]"
                  style={{ width: `${pct}%` }}
                />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
