import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Clock,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Server,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { ProviderHealthDialog } from './ProviderHealthDialog';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Beranda', icon: Home },
  { to: '/search', label: 'Cari Anime', icon: Search },
  { to: '/watchlist', label: 'Watchlist', icon: Bookmark },
  { to: '/history', label: 'Riwayat', icon: Clock },
] as const;

export function Layout({ children }: LayoutProps) {
  const navigate = useNavigate();
  const [searchValue, setSearchValue] = useState('');
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const watchlistCount = useAppStore((s) => s.watchlist.length);
  const providerStatuses = useAppStore((s) => s.providerStatuses);
  const setHealthDialogOpen = useAppStore((s) => s.setHealthDialogOpen);

  const healthyCount = providerStatuses.filter((p) => p.healthy).length;

  const handleTopSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F5F5F7] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col sticky top-0 h-screen shrink-0 border-r border-white/[0.07] bg-[#121214] transition-all duration-200 ease-out z-30',
          sidebarCollapsed ? 'w-[76px]' : 'w-[240px]',
        )}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-white/[0.06]">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#F5F5F7] whitespace-nowrap shrink-0 overflow-hidden"
          >
            {sidebarCollapsed ? 'AS' : 'AnimeStudio'}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/[0.06] cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between gap-3 h-11 px-3 rounded-[12px] text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]',
                    isActive
                      ? 'bg-[#7C5CFF]/15 text-[#F5F5F7]'
                      : 'text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/[0.05]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0',
                          isActive ? 'text-[#7C5CFF]' : 'text-current',
                        )}
                      />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && item.to === '/watchlist' && watchlistCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-[#A1A1A6]">
                        {watchlistCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => setHealthDialogOpen(true)}
            className="w-full flex items-center justify-between gap-2 h-10 px-3 rounded-[10px] text-xs text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Server className="w-4 h-4 text-[#5C9DFF] shrink-0" />
              {!sidebarCollapsed && <span>Server Stream</span>}
            </span>
            {!sidebarCollapsed && providerStatuses.length > 0 && (
              <span className="font-mono tabular-nums text-[#A1A1A6]">
                {healthyCount}/{providerStatuses.length}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-30 h-12 md:h-14 border-b border-white/[0.07] glass-surface px-4 md:px-8 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="md:hidden text-base font-bold tracking-tight text-[#F5F5F7] whitespace-nowrap shrink-0"
          >
            AnimeStudio
          </Link>

          <form onSubmit={handleTopSearch} className="flex-1 max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6E6E73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Cari judul anime…"
                aria-label="Cari judul anime"
                className="w-full h-9 md:h-10 rounded-[10px] bg-[#1A1A1D]/90 border border-white/[0.08] pl-9 pr-3 text-sm text-[#F5F5F7] placeholder:text-[#6E6E73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF]"
              />
            </div>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHealthDialogOpen(true)}
              aria-label="Periksa status server"
              className="md:hidden w-10 h-10 rounded-[10px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/[0.06] cursor-pointer"
            >
              <Server className="w-4 h-4" />
            </button>
            <Link
              to="/search"
              className="hidden sm:inline-flex items-center h-9 px-4 rounded-[10px] bg-[#7C5CFF] text-xs font-semibold text-[#F5F5F7] hover:bg-[#6B4AEF] transition-colors whitespace-nowrap shrink-0"
            >
              Jelajahi Katalog
            </Link>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-8 py-6 md:py-8">
          {children}
        </main>

        <footer className="border-t border-white/[0.06] px-4 md:px-8 py-5 text-xs text-[#6E6E73] flex flex-wrap items-center justify-between gap-3">
          <span>AnimeStudio — Katalog metadata didukung oleh AniList &amp; Jikan.</span>
          <span>Simpanan Watchlist &amp; Riwayat tersimpan lokal di perangkat Anda.</span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation (4 thumb targets, <=15% viewport height) */}
      <nav
        aria-label="Navigasi utama mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 pb-safe border-t border-white/[0.08] glass-surface grid grid-cols-4 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-[#7C5CFF]' : 'text-[#A1A1A6]',
                )
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate">{item.label.replace(' Anime', '')}</span>
            </NavLink>
          );
        })}
      </nav>

      <ProviderHealthDialog />
    </div>
  );
}
