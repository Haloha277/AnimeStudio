import { useState } from 'react';
import { CheckCircle2, RefreshCw, Server, X, XCircle } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { providerRegistry } from '../lib/providers/registry';
import { Button } from './ui/button';

export function ProviderHealthDialog() {
  const open = useAppStore((s) => s.healthDialogOpen);
  const setOpen = useAppStore((s) => s.setHealthDialogOpen);
  const statuses = useAppStore((s) => s.providerStatuses);
  const setStatuses = useAppStore((s) => s.setProviderStatuses);
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  const handleRecheck = async () => {
    setChecking(true);
    try {
      const next = await providerRegistry.runHealthChecks();
      setStatuses(next);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Status Provider Streaming"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-[20px] border border-white/10 glass-surface p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-[#7C5CFF]" />
            <h2 className="text-lg font-semibold text-[#F5F5F7]">
              Status Provider Streaming
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup dialog"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#A1A1A6] hover:text-[#F5F5F7] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#A1A1A6]">
          AnimeStudio memeriksa kesehatan setiap server saat aplikasi dibuka dan otomatis melewati server yang mati dalam rotasi pemutaran.
        </p>

        <div className="space-y-2.5">
          {statuses.length === 0 ? (
            <div className="text-sm text-[#A1A1A6] py-6 text-center rounded-[12px] bg-[#121214] border border-white/[0.06]">
              Menjalankan pemeriksaan awal provider…
            </div>
          ) : (
            statuses.map((provider) => (
              <div
                key={provider.name}
                className="flex items-center justify-between gap-3 rounded-[12px] bg-[#121214] border border-white/[0.07] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#F5F5F7] capitalize">
                      {provider.name}
                    </span>
                    <span className="text-xs text-[#6E6E73]">
                      Prioritas #{provider.priority} · {provider.subtitleLang}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#6E6E73] truncate mt-0.5">
                    {provider.baseUrl}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {provider.healthy ? (
                    <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#30D158]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Aktif ({provider.latencyMs}ms)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#FF453A]">
                      <XCircle className="w-4 h-4" />
                      <span>Offline</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={handleRecheck} disabled={checking}>
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>Periksa Ulang</span>
          </Button>
          <Button variant="default" size="sm" onClick={() => setOpen(false)}>
            Tutup
          </Button>
        </div>
      </div>
    </div>
  );
}
