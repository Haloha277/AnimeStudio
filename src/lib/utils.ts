import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Anime, AnimeStatus } from '../types/anime';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function stripHtml(input: string | null | undefined): string {
  if (!input) return 'Sinopsis belum tersedia.';
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

export function getDisplayTitle(anime: Pick<Anime, 'title'>): string {
  return anime.title.english || anime.title.romaji || anime.title.native || 'Tanpa Judul';
}

export function formatStatusLabel(status: AnimeStatus): { label: string; tone: 'success' | 'warning' | 'neutral' } {
  switch (status) {
    case 'RELEASING':
      return { label: 'Ongoing', tone: 'success' };
    case 'FINISHED':
      return { label: 'Tamat', tone: 'neutral' };
    case 'NOT_YET_RELEASED':
      return { label: 'Segera', tone: 'warning' };
    case 'HIATUS':
      return { label: 'Hiatus', tone: 'warning' };
    case 'CANCELLED':
      return { label: 'Dibatalkan', tone: 'neutral' };
    default:
      return { label: 'Arsip', tone: 'neutral' };
  }
}

export function formatScore(score: number | null): string {
  if (score === null || !Number.isFinite(score) || score <= 0) return 'N/A';
  // AniList returns 0-100, normalize to 0-10 scale with 1 decimal
  const normalized = score > 10 ? score / 10 : score;
  return normalized.toFixed(1);
}

export function buildProxiedStreamUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/api/')) return url;
  return `/api/proxy/stream?url=${encodeURIComponent(url)}`;
}
