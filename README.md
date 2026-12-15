# AnimeStudio

Platform streaming anime gratis dengan subtitle Indonesia, metadata multi-provider (AniList GraphQL + Jikan REST fallback), rotasi stream provider otomatis, dan pemutar HLS (`hls.js`) + MP4 adaptif.

## Arsitektur & Struktur File

```text
├── server.ts                         # Express proxy server (CORS bypass, HLS manifest rewriter, health check)
├── index.html                        # Entry HTML & Google Fonts (Plus Jakarta Sans, DM Sans, JetBrains Mono)
├── tailwind.config.ts                # Palet warna, tipografi, dan radius desain AnimeStudio
├── package.json                      # Dependensi & script dev/build/start
├── .env.example                      # Template environment variables
└── src/
    ├── App.tsx                       # Router, React Query client, ErrorBoundary per route, Toaster
    ├── index.css                     # Tailwind CSS v4 & utility glassmorphism
    ├── types/anime.ts                # Tipe TypeScript strict (tanpa `any`)
    ├── store/useAppStore.ts          # Zustand UI state & localStorage persistence (watchlist, history)
    ├── lib/
    │   ├── utils.ts                  # Helper format timestamp, status, skor, proxy URL
    │   ├── cache/idb.ts              # Cache metadata IndexedDB via idb-keyval (TTL 5 menit)
    │   └── providers/
    │       ├── anilist.ts            # Primary metadata provider (AniList GraphQL)
    │       ├── jikan.ts              # Fallback metadata provider (Jikan REST v4)
    │       ├── anipy.ts              # Stream provider #1
    │       ├── consumet.ts           # Stream provider #2
    │       ├── wajik.ts              # Stream provider #3 (Sub Indo)
    │       ├── kumanime.ts           # Stream provider #4 (Sub Indo)
    │       └── registry.ts           # ProviderRegistry (health check, timeout 8s, rotasi prioritas)
    ├── components/
    │   ├── ui/                       # Primitif tombol, input, skeleton
    │   ├── AnimeCard.tsx             # Kartu anime 2:3 dengan hover overlay "Tonton"
    │   ├── EpisodeList.tsx           # Grid episode dengan penanda selesai & episode aktif
    │   ├── VideoPlayer.tsx           # Pemutar HLS.js + MP4 dengan kontrol kustom & fallback UI
    │   ├── ProviderHealthDialog.tsx  # Modal diagnostik status server streaming
    │   ├── Skeleton.tsx              # Skeleton loader per halaman
    │   ├── EmptyState.tsx            # State kosong dengan ikon & aksi
    │   ├── ErrorBoundary.tsx         # Error boundary per route
    │   └── Layout.tsx                # Sidebar desktop + Top bar + Bottom nav mobile
    └── pages/
        ├── HomePage.tsx              # Beranda (Trending Hero, Continue Watching, Genre Filter, Ongoing)
        ├── SearchPage.tsx            # Pencarian debounced 300ms + filter genre & status
        ├── DetailPage.tsx            # Banner, sinopsis, info, tombol Watchlist & daftar episode
        ├── WatchPage.tsx             # Pemutar video + pemilih server + navigasi episode
        ├── WatchlistPage.tsx         # Daftar simpanan lokal
        └── HistoryPage.tsx           # Riwayat tontonan & posisi detik terakhir
```

## Setup & Menjalankan Aplikasi

1. Salin `.env.example` menjadi `.env` (opsional jika ingin mengganti URL self-hosted stream API):
   ```bash
   cp .env.example .env
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Jalankan mode development:
   ```bash
   npm run dev
   ```
4. Build production:
   ```bash
   npm run build
   npm start
   ```

## Environment Variables

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `ANIPY_API_URL` | `https://anipy.vercel.app` | Base URL provider Anipy |
| `CONSUMET_API_URL` | `https://api.consumet.org` | Base URL provider Consumet |
| `WAJIK_API_URL` | `https://wajik-anime-api.vercel.app` | Base URL provider Wajik Sub Indo |
| `KUMANIME_API_URL` | `https://kumanime-api.vercel.app` | Base URL provider Kumanime Sub Indo |

## Cara Menambah Stream Provider Baru

1. Tambahkan konfigurasi URL provider ke `STREAM_PROVIDERS` di `server.ts` agar proxy `/api/proxy/json` mengizinkan domainnya secara aman.
2. Buat file adapter baru di `src/lib/providers/<nama>.ts` yang mengimplementasikan interface `StreamProviderAdapter`:
   ```ts
   import type { StreamProviderAdapter } from './anipy';

   export const myProvider: StreamProviderAdapter = {
     name: 'myprovider',
     label: 'My Provider (Server 5)',
     priority: 5,
     subtitleLang: 'Indonesia',
     async fetchStream(animeTitle, episode, signal) {
       // Fetch via /api/proxy/json?provider=myprovider&path=...
       return { sources: [], subtitles: [], downloadUrl: null };
     },
   };
   ```
3. Daftarkan adapter tersebut di `src/lib/providers/registry.ts` menggunakan `providerRegistry.register(...)`.
