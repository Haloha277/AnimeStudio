import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search as SearchIcon, X } from 'lucide-react';
import { ANIME_GENRES, searchAnime } from '../lib/providers/anilist';
import { cn } from '../lib/utils';
import { AnimeCard } from '../components/AnimeCard';
import { AnimeGridSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'RELEASING', label: 'Ongoing' },
  { value: 'FINISHED', label: 'Tamat' },
] as const;

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [inputValue, setInputValue] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedGenre, setSelectedGenre] = useState('Semua');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'RELEASING' | 'FINISHED'>('ALL');

  // Sync URL ?q= changes (e.g. from top bar search)
  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    setInputValue(paramQ);
    setDebouncedQuery(paramQ);
  }, [searchParams]);

  // 300ms debounce
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(inputValue);
      if (inputValue.trim()) {
        setSearchParams({ q: inputValue.trim() }, { replace: true });
      } else if (searchParams.has('q')) {
        setSearchParams({}, { replace: true });
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [inputValue, searchParams, setSearchParams]);

  const searchQuery = useQuery({
    queryKey: ['anime', 'search', debouncedQuery, selectedGenre, selectedStatus],
    queryFn: () => searchAnime(debouncedQuery, selectedGenre, selectedStatus),
    staleTime: 5 * 60 * 1000,
  });

  const results = searchQuery.data?.items || [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#F5F5F7]">
          Cari Anime
        </h1>
        <p className="text-sm text-[#A1A1A6]">
          Telusuri katalog AniList &amp; Jikan berdasarkan judul, genre, atau status tayang.
        </p>
      </div>

      {/* Search Bar & Filters */}
      <div className="space-y-4 rounded-[16px] border border-white/[0.07] bg-[#121214] p-4 md:p-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 text-[#6E6E73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ketik judul anime (misal: Frieren, Jujutsu Kaisen, One Piece)…"
              aria-label="Kata kunci pencarian anime"
              className="w-full h-11 rounded-[12px] bg-[#0A0A0B] border border-white/10 pl-10 pr-10 text-sm text-[#F5F5F7] placeholder:text-[#6E6E73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]"
            />
            {inputValue && (
              <button
                type="button"
                onClick={() => setInputValue('')}
                aria-label="Hapus kata kunci"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-[8px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-[#0A0A0B] p-1 rounded-[12px] border border-white/[0.08] shrink-0">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => setSelectedStatus(st.value)}
                className={cn(
                  'h-9 px-3 rounded-[9px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  selectedStatus === st.value
                    ? 'bg-[#7C5CFF] text-[#F5F5F7]'
                    : 'text-[#A1A1A6] hover:text-[#F5F5F7]',
                )}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {ANIME_GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setSelectedGenre(genre)}
              className={cn(
                'h-8 px-3 rounded-[8px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                selectedGenre === genre
                  ? 'bg-[#5C9DFF]/20 text-[#5C9DFF] border border-[#5C9DFF]/40'
                  : 'bg-[#1A1A1D] text-[#A1A1A6] hover:text-[#F5F5F7]',
              )}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-[#A1A1A6]">
        <span className="font-mono tabular-nums">
          {searchQuery.isLoading
            ? 'Mencari…'
            : `${results.length} hasil ditemukan${debouncedQuery ? ` untuk "${debouncedQuery}"` : ''}`}
        </span>
        {searchQuery.data?.provider && (
          <span>
            Provider: {searchQuery.data.provider === 'jikan' ? 'Jikan REST' : 'AniList GraphQL'}
          </span>
        )}
      </div>

      {/* Grid */}
      {searchQuery.isLoading ? (
        <AnimeGridSkeleton count={10} />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<SearchIcon className="w-6 h-6" />}
          title="Anime Tidak Ditemukan"
          description="Coba ubah kata kunci pencarian, atau reset filter genre dan status."
          actionLabel="Reset Pencarian"
          onAction={() => {
            setInputValue('');
            setSelectedGenre('Semua');
            setSelectedStatus('ALL');
          }}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
          {results.map((anime) => (
            <AnimeCard key={anime.id} anime={anime} />
          ))}
        </div>
      )}
    </div>
  );
}
