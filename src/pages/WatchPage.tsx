import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, ChevronRight, Film } from 'lucide-react';
import { toast } from 'sonner';
import { fetchAnimeById } from '../lib/providers/anilist';
import { providerRegistry } from '../lib/providers/registry';
import { getDisplayTitle } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { VideoPlayer } from '../components/VideoPlayer';
import { EpisodeList } from '../components/EpisodeList';
import { WatchPageSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { Button } from '../components/ui/button';

export function WatchPage() {
  const navigate = useNavigate();
  const { id, ep } = useParams<{ id: string; ep: string }>();
  const animeId = Number(id);
  const episodeNumber = Math.max(1, Number(ep) || 1);

  const preferredProvider = useAppStore((s) => s.preferredProvider);
  const setPreferredProvider = useAppStore((s) => s.setPreferredProvider);
  const providerStatuses = useAppStore((s) => s.providerStatuses);
  const toggleWatchlist = useAppStore((s) => s.toggleWatchlist);
  const inWatchlist = useAppStore((s) => s.isInWatchlist(animeId));

  // Metadata query (cached 5 minutes)
  const animeQuery = useQuery({
    queryKey: ['anime', 'detail', animeId],
    queryFn: () => fetchAnimeById(animeId),
    enabled: Number.isFinite(animeId) && animeId > 0,
    staleTime: 5 * 60 * 1000,
  });

  const anime = animeQuery.data;
  const searchTitle = anime ? anime.title.romaji || getDisplayTitle(anime) : '';

  // Stream resolution query: ephemeral, NEVER cached (staleTime: 0, gcTime: 0)
  const streamQuery = useQuery({
    queryKey: ['stream', animeId, episodeNumber, preferredProvider, searchTitle],
    queryFn: () =>
      providerRegistry.getStream(searchTitle, episodeNumber, preferredProvider),
    enabled: Boolean(searchTitle),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  if (animeQuery.isLoading) {
    return <WatchPageSkeleton />;
  }

  if (!anime) {
    return (
      <EmptyState
        icon={<Film className="w-6 h-6" />}
        title="Anime Tidak Ditemukan"
        description="Metadata anime tidak tersedia untuk memutar episode ini."
        actionLabel="Kembali ke Beranda"
        onAction={() => navigate('/')}
      />
    );
  }

  const title = getDisplayTitle(anime);
  const totalEpisodes =
    anime.episodes ||
    (anime.nextAiringEpisode
      ? Math.max(episodeNumber, anime.nextAiringEpisode.episode - 1)
      : Math.max(episodeNumber, 12));

  const streamData = streamQuery.data;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#A1A1A6] truncate">
        <Link to="/" className="hover:text-[#F5F5F7] transition-colors shrink-0">
          Beranda
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#6E6E73]" />
        <Link
          to={`/anime/${anime.id}`}
          className="hover:text-[#F5F5F7] transition-colors truncate"
        >
          {title}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#6E6E73]" />
        <span className="text-[#F5F5F7] font-mono shrink-0">Episode {episodeNumber}</span>
      </nav>

      {/* Player */}
      <VideoPlayer
        anime={anime}
        episode={episodeNumber}
        totalEpisodes={totalEpisodes}
        sources={streamData?.sources || []}
        subtitles={streamData?.subtitles || []}
        activeProvider={streamData?.provider || 'none'}
        triedProviders={streamData?.triedProviders || []}
        downloadUrl={streamData?.downloadUrl || null}
        isLoadingStream={streamQuery.isFetching}
        providerStatuses={providerStatuses}
        selectedProvider={preferredProvider}
        onSelectProvider={(prov) => {
          setPreferredProvider(prov);
        }}
        onRetryStream={() => void streamQuery.refetch()}
        onPrevEpisode={() => {
          if (episodeNumber > 1) {
            navigate(`/watch/${anime.id}/${episodeNumber - 1}`);
          }
        }}
        onNextEpisode={() => {
          if (episodeNumber < totalEpisodes) {
            navigate(`/watch/${anime.id}/${episodeNumber + 1}`);
          }
        }}
      />

      {/* Episode Title + Quick Watchlist */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold text-[#F5F5F7]">
            {title} — Episode {episodeNumber}
          </h1>
          <p className="text-xs text-[#A1A1A6]">
            {streamData && streamData.provider !== 'none'
              ? `Diputar dari server ${streamData.provider}`
              : 'Gunakan pemilih server di atas jika stream belum termuat'}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            const added = toggleWatchlist(anime);
            toast[added ? 'success' : 'info'](
              added ? `"${title}" disimpan ke Watchlist` : `"${title}" dihapus dari Watchlist`,
            );
          }}
        >
          {inWatchlist ? (
            <>
              <BookmarkCheck className="w-4 h-4 text-[#7C5CFF]" />
              <span>Tersimpan</span>
            </>
          ) : (
            <>
              <Bookmark className="w-4 h-4" />
              <span>Simpan Watchlist</span>
            </>
          )}
        </Button>
      </div>

      {/* Episode Selector Grid */}
      <EpisodeList
        animeId={anime.id}
        totalEpisodes={totalEpisodes}
        currentEpisode={episodeNumber}
      />
    </div>
  );
}
