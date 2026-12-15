import { useEffect, useRef, useState, type FormEvent } from 'react';
import Hls from 'hls.js';
import {
  AlertCircle,
  Captions,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RefreshCw,
  Server,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  Anime,
  ProviderAttemptLog,
  ProviderHealth,
  StreamSource,
  SubtitleTrack,
} from '../types/anime';
import { buildProxiedStreamUrl, cn, formatTimestamp } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { Button } from './ui/button';
import { Input } from './ui/input';

interface VideoPlayerProps {
  anime: Anime;
  episode: number;
  totalEpisodes: number;
  sources: StreamSource[];
  subtitles: SubtitleTrack[];
  activeProvider: string;
  triedProviders: ProviderAttemptLog[];
  downloadUrl: string | null;
  isLoadingStream: boolean;
  providerStatuses: ProviderHealth[];
  selectedProvider: string | null;
  onSelectProvider: (provider: string | null) => void;
  onRetryStream: () => void;
  onPrevEpisode: () => void;
  onNextEpisode: () => void;
}

export function VideoPlayer({
  anime,
  episode,
  totalEpisodes,
  sources,
  subtitles,
  activeProvider,
  triedProviders,
  downloadUrl,
  isLoadingStream,
  providerStatuses,
  selectedProvider,
  onSelectProvider,
  onRetryStream,
  onPrevEpisode,
  onNextEpisode,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideControlsTimer = useRef<number | null>(null);

  const [customSource, setCustomSource] = useState<StreamSource | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [selectedSourceIdx, setSelectedSourceIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hlsLevels, setHlsLevels] = useState<Array<{ index: number; label: string }>>([]);
  const [currentLevel, setCurrentLevel] = useState(-1);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [showServerMenu, setShowServerMenu] = useState(false);

  const subtitleEnabled = useAppStore((s) => s.subtitleEnabled);
  const setSubtitleEnabled = useAppStore((s) => s.setSubtitleEnabled);
  const recordProgress = useAppStore((s) => s.recordProgress);
  const getEpisodeResumeTime = useAppStore((s) => s.getEpisodeResumeTime);

  const effectiveSources = customSource ? [customSource] : sources;
  const currentSource = effectiveSources[selectedSourceIdx] || effectiveSources[0] || null;

  // Reset custom override when switching episode or anime
  useEffect(() => {
    setCustomSource(null);
    setSelectedSourceIdx(0);
    setPlayerError(null);
    setHlsLevels([]);
    setCurrentLevel(-1);
  }, [anime.id, episode]);

  // Attach HLS or native MP4 playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentSource) return;

    setPlayerError(null);
    setIsBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const streamUrl = currentSource.proxiedUrl || currentSource.url;
    const resumeAt = getEpisodeResumeTime(anime.id, episode);

    const applyResumePosition = () => {
      if (resumeAt > 3 && Number.isFinite(video.duration) && resumeAt < video.duration - 5) {
        video.currentTime = resumeAt;
      }
    };

    if (currentSource.isM3U8 && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 60,
      });
      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        setIsBuffering(false);
        const levels = data.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setHlsLevels(levels);
        applyResumePosition();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              setPlayerError('Koneksi stream terputus. Coba ganti server atau muat ulang.');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              setPlayerError('Format stream tidak dapat diputar oleh browser.');
              hls.destroy();
              break;
          }
          setIsBuffering(false);
        }
      });
    } else if (currentSource.isM3U8 && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      video.addEventListener('loadedmetadata', applyResumePosition, { once: true });
    } else {
      video.src = streamUrl;
      video.addEventListener('loadedmetadata', applyResumePosition, { once: true });
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [anime.id, episode, currentSource, getEpisodeResumeTime]);

  // Sync subtitle track visibility
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = subtitleEnabled ? (i === 0 ? 'showing' : 'hidden') : 'disabled';
    }
  }, [subtitleEnabled, subtitles, currentSource]);

  // Save watch progress periodically
  useEffect(() => {
    if (!currentSource) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (video && !video.paused && video.currentTime > 1) {
        recordProgress({
          anime,
          episode,
          currentTime: video.currentTime,
          duration: video.duration || 0,
        });
      }
    }, 5000);

    return () => {
      window.clearInterval(interval);
      const video = videoRef.current;
      if (video && video.currentTime > 1) {
        recordProgress({
          anime,
          episode,
          currentTime: video.currentTime,
          duration: video.duration || 0,
        });
      }
    };
  }, [anime, episode, currentSource, recordProgress]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const revealControls = () => {
    setControlsVisible(true);
    if (hideControlsTimer.current) {
      window.clearTimeout(hideControlsTimer.current);
    }
    hideControlsTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
      }
    }, 2800);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => {
        setPlayerError('Browser memblokir pemutaran otomatis. Tekan Play kembali.');
      });
    } else {
      video.pause();
    }
    revealControls();
  };

  const handleSeek = (nextTime: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(nextTime)) return;
    video.currentTime = Math.max(0, Math.min(nextTime, video.duration || 0));
    setCurrentTime(video.currentTime);
    revealControls();
  };

  const handleVolumeChange = (val: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = val;
    video.muted = val === 0;
    setVolume(val);
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const cyclePlaybackRate = () => {
    const rates = [0.75, 1, 1.25, 1.5];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    if (videoRef.current) {
      videoRef.current.playbackRate = next;
    }
    setPlaybackRate(next);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => undefined);
    } else {
      await document.exitFullscreen().catch(() => undefined);
    }
  };

  const handleQualityChange = (levelIndex: number) => {
    setCurrentLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handleCustomStreamSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    const isM3U8 = trimmed.includes('.m3u8');
    setCustomSource({
      url: trimmed,
      quality: 'Custom',
      isM3U8,
      proxiedUrl: isM3U8
        ? buildProxiedStreamUrl(trimmed)
        : `/api/proxy/segment?url=${encodeURIComponent(trimmed)}`,
    });
  };

  // Keyboard shortcuts when player focused or hovered
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        handleSeek((videoRef.current?.currentTime || 0) + 10);
      } else if (e.key === 'ArrowLeft') {
        handleSeek((videoRef.current?.currentTime || 0) - 10);
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  return (
    <div className="space-y-4">
      <div
        ref={containerRef}
        onMouseMove={revealControls}
        onMouseLeave={() => {
          if (isPlaying) setControlsVisible(false);
        }}
        className="relative aspect-video w-full overflow-hidden rounded-[16px] bg-[#0A0A0B] border border-white/[0.08] select-none"
      >
        {/* Loading stream resolution */}
        {isLoadingStream && !currentSource && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#121214]/95 p-6 text-center">
            <Loader2 className="w-8 h-8 text-[#7C5CFF] animate-spin" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F5F5F7]">
                Menghubungkan ke server streaming…
              </p>
              <p className="text-xs text-[#A1A1A6]">
                Mencoba Anipy, Consumet, Wajik, dan Kumanime secara berurutan
              </p>
            </div>
          </div>
        )}

        {/* Fallback UI if no stream sources found across all providers */}
        {!isLoadingStream && !currentSource && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#121214] p-5 md:p-8 text-center overflow-y-auto">
            <div className="max-w-lg w-full space-y-4">
              <div className="w-11 h-11 rounded-[12px] bg-[#FF9F0A]/12 border border-[#FF9F0A]/25 flex items-center justify-center text-[#FF9F0A] mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base md:text-lg font-semibold text-[#F5F5F7]">
                  Stream Episode {episode} Belum Tersedia dari Provider Publik
                </h3>
                <p className="text-xs md:text-sm text-[#A1A1A6]">
                  Semua provider telah dicoba dengan batas waktu 8 detik per server.
                  Anda dapat mencoba ulang, mengganti server, atau memuat URL M3U8/MP4 secara langsung.
                </p>
              </div>

              {triedProviders.length > 0 && (
                <div className="grid grid-cols-2 gap-2 text-left bg-[#0A0A0B] p-3 rounded-[12px] border border-white/[0.06]">
                  {triedProviders.map((attempt) => (
                    <div
                      key={attempt.provider}
                      className="flex items-center justify-between gap-2 text-xs px-2 py-1.5 rounded-[8px] bg-[#1A1A1D]"
                    >
                      <span className="font-medium text-[#F5F5F7] capitalize">
                        {attempt.provider}
                      </span>
                      <span className="font-mono tabular-nums text-[#FF453A] truncate">
                        {attempt.error || 'Gagal'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button onClick={onRetryStream} size="sm" variant="default">
                  <RefreshCw className="w-3.5 h-3.5" />
                  Coba Ulang Server
                </Button>
                {(['anipy', 'consumet', 'wajik', 'kumanime'] as const).map((srv) => (
                  <Button
                    key={srv}
                    size="sm"
                    variant={selectedProvider === srv ? 'default' : 'secondary'}
                    onClick={() => onSelectProvider(srv)}
                    className="capitalize"
                  >
                    {srv}
                  </Button>
                ))}
              </div>

              <form
                onSubmit={handleCustomStreamSubmit}
                className="flex items-center gap-2 pt-2 border-t border-white/[0.06]"
              >
                <Input
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="Tempel URL .m3u8 atau .mp4 langsung..."
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  Putar
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* Native Video Element */}
        <video
          ref={videoRef}
          onClick={togglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onTimeUpdate={() => {
            const v = videoRef.current;
            if (!v) return;
            setCurrentTime(v.currentTime);
            if (v.buffered.length > 0) {
              setBufferedEnd(v.buffered.end(v.buffered.length - 1));
            }
          }}
          onLoadedMetadata={() => {
            const v = videoRef.current;
            if (!v) return;
            setDuration(v.duration || 0);
            setIsBuffering(false);
          }}
          onError={() => {
            setIsBuffering(false);
            if (currentSource) {
              setPlayerError('Gagal memuat media video. Coba ganti server di kontrol bawah.');
            }
          }}
          playsInline
          crossOrigin="anonymous"
          className="h-full w-full bg-black object-contain cursor-pointer"
        >
          {subtitles.map((track, idx) => (
            <track
              key={`${track.lang}-${idx}`}
              kind="subtitles"
              src={track.url}
              srcLang={track.lang}
              label={track.label}
              default={idx === 0}
            />
          ))}
        </video>

        {/* Buffering indicator */}
        {isBuffering && currentSource && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
            <Loader2 className="w-9 h-9 text-[#7C5CFF] animate-spin" />
          </div>
        )}

        {/* Runtime playback error banner */}
        {playerError && currentSource && (
          <div className="absolute top-4 left-4 right-4 z-30 flex items-center justify-between gap-3 rounded-[12px] bg-[#121214]/95 border border-[#FF453A]/35 px-4 py-2.5 text-xs text-[#F5F5F7]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#FF453A] shrink-0" />
              <span>{playerError}</span>
            </div>
            <Button size="sm" variant="secondary" onClick={onRetryStream}>
              Coba Server Lain
            </Button>
          </div>
        )}

        {/* Custom Controls Overlay */}
        {currentSource && (
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#0A0A0B]/95 via-[#0A0A0B]/70 to-transparent px-4 pb-3 pt-10 transition-opacity duration-200',
              controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none',
            )}
          >
            {/* Seek Bar */}
            <div className="group/seek relative mb-3 flex items-center h-4 cursor-pointer">
              <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden group-hover/seek:h-2 transition-all">
                <div
                  className="absolute inset-y-0 left-0 bg-white/30"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#7C5CFF]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                aria-label="Posisi pemutaran"
                min={0}
                max={duration || 100}
                step={0.5}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            {/* Bottom Controls Row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Jeda' : 'Putar'}
                  className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[#F5F5F7] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
                </button>

                <button
                  type="button"
                  onClick={onPrevEpisode}
                  disabled={episode <= 1}
                  aria-label="Episode sebelumnya"
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={onNextEpisode}
                  disabled={episode >= totalEpisodes}
                  aria-label="Episode berikutnya"
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {/* Volume */}
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan'}
                    className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 cursor-pointer"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    aria-label="Volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="w-16 accent-[#7C5CFF] cursor-pointer"
                  />
                </div>

                {/* Timestamp in JetBrains Mono */}
                <div className="text-xs font-mono tabular-nums text-[#F5F5F7] pl-1 whitespace-nowrap">
                  <span>{formatTimestamp(currentTime)}</span>
                  <span className="text-[#6E6E73] mx-1">/</span>
                  <span className="text-[#A1A1A6]">{formatTimestamp(duration)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Subtitle toggle */}
                <button
                  type="button"
                  onClick={() => setSubtitleEnabled(!subtitleEnabled)}
                  aria-label="Toggle Subtitle Indonesia"
                  className={cn(
                    'h-9 px-2.5 rounded-[8px] flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0',
                    subtitleEnabled
                      ? 'bg-[#7C5CFF]/25 text-[#F5F5F7] border border-[#7C5CFF]/50'
                      : 'text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10',
                  )}
                >
                  <Captions className="w-4 h-4" />
                  <span className="hidden sm:inline">Sub ID</span>
                </button>

                {/* Playback rate */}
                <button
                  type="button"
                  onClick={cyclePlaybackRate}
                  aria-label="Kecepatan putar"
                  className="h-9 px-2.5 rounded-[8px] text-xs font-mono tabular-nums text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {playbackRate}x
                </button>

                {/* HLS Quality Selector */}
                {hlsLevels.length > 0 && (
                  <select
                    aria-label="Kualitas video"
                    value={currentLevel}
                    onChange={(e) => handleQualityChange(Number(e.target.value))}
                    className="h-9 px-2 rounded-[8px] bg-[#1A1A1D] border border-white/10 text-xs font-mono text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] cursor-pointer"
                  >
                    <option value={-1}>Auto</option>
                    {hlsLevels.map((lvl) => (
                      <option key={lvl.index} value={lvl.index}>
                        {lvl.label}
                      </option>
                    ))}
                  </select>
                )}

                {/* Fullscreen */}
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Player Control Strip Below Video: Server Selector, Quality Sources, Episode Prev/Next */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-white/[0.07] bg-[#121214] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowServerMenu((v) => !v)}
            >
              <Server className="w-3.5 h-3.5 text-[#7C5CFF]" />
              <span>
                Server:{' '}
                <strong className="capitalize font-semibold">
                  {customSource
                    ? 'Custom URL'
                    : selectedProvider || (activeProvider !== 'none' ? activeProvider : 'Otomatis')}
                </strong>
              </span>
            </Button>

            {showServerMenu && (
              <div className="absolute left-0 top-11 z-30 w-64 rounded-[12px] border border-white/10 bg-[#1A1A1D] p-1.5 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    onSelectProvider(null);
                    setShowServerMenu(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-xs text-left transition-colors cursor-pointer',
                    selectedProvider === null
                      ? 'bg-[#7C5CFF]/20 text-[#F5F5F7]'
                      : 'text-[#A1A1A6] hover:bg-white/5 hover:text-[#F5F5F7]',
                  )}
                >
                  <span>Otomatis (Prioritas)</span>
                  <span className="text-[11px] text-[#5C9DFF]">Auto</span>
                </button>

                {(['anipy', 'consumet', 'wajik', 'kumanime'] as const).map((name) => {
                  const health = providerStatuses.find((p) => p.name === name);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        onSelectProvider(name);
                        setShowServerMenu(false);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-xs text-left transition-colors cursor-pointer',
                        selectedProvider === name
                          ? 'bg-[#7C5CFF]/20 text-[#F5F5F7]'
                          : 'text-[#A1A1A6] hover:bg-white/5 hover:text-[#F5F5F7]',
                      )}
                    >
                      <span className="capitalize">{name}</span>
                      <span
                        className={cn(
                          'font-mono tabular-nums text-[11px]',
                          health
                            ? health.healthy
                              ? 'text-[#30D158]'
                              : 'text-[#FF453A]'
                            : 'text-[#6E6E73]',
                        )}
                      >
                        {health ? (health.healthy ? `${health.latencyMs}ms` : 'Offline') : 'Siap'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {effectiveSources.length > 1 && (
            <div className="flex items-center gap-1">
              {effectiveSources.map((src, idx) => (
                <button
                  key={`${src.quality}-${idx}`}
                  type="button"
                  onClick={() => setSelectedSourceIdx(idx)}
                  className={cn(
                    'h-9 px-3 rounded-[8px] text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0',
                    idx === selectedSourceIdx
                      ? 'bg-[#7C5CFF] text-[#F5F5F7]'
                      : 'bg-[#1A1A1D] text-[#A1A1A6] hover:text-[#F5F5F7]',
                  )}
                >
                  {src.quality}
                </button>
              ))}
            </div>
          )}

          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-[#1A1A1D] border border-white/10 text-xs text-[#A1A1A6] hover:text-[#F5F5F7] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </a>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={episode <= 1}
            onClick={onPrevEpisode}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Ep Sebelumnya</span>
          </Button>
          <Button
            size="sm"
            variant="default"
            disabled={episode >= totalEpisodes}
            onClick={onNextEpisode}
          >
            <span>Ep Selanjutnya</span>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
