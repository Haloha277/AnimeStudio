import type {
  ProviderAttemptLog,
  ProviderHealth,
  StreamResolutionResult,
} from '../../types/anime';
import { anipyProvider, type StreamProviderAdapter } from './anipy';
import { consumetProvider } from './consumet';
import { wajikProvider } from './wajik';
import { kumanimeProvider } from './kumanime';

const PROVIDER_TIMEOUT_MS = 8000;

interface RegisteredProvider {
  adapter: StreamProviderAdapter;
  baseUrl: string;
  healthy: boolean;
  healthCheck: () => Promise<boolean>;
}

export class ProviderRegistry {
  private providers: Map<string, RegisteredProvider> = new Map();
  private lastHealthSnapshot: ProviderHealth[] = [];

  register(
    name: string,
    baseUrl: string,
    healthCheck: () => Promise<boolean>,
    adapter: StreamProviderAdapter,
  ): void {
    this.providers.set(name, {
      adapter,
      baseUrl,
      healthy: true,
      healthCheck,
    });
  }

  getRegisteredAdapters(): StreamProviderAdapter[] {
    return Array.from(this.providers.values())
      .map((entry) => entry.adapter)
      .sort((a, b) => a.priority - b.priority);
  }

  async runHealthChecks(): Promise<ProviderHealth[]> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch('/api/providers/health', {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Health endpoint HTTP ${res.status}`);
        }
        const json = (await res.json()) as { providers?: ProviderHealth[] };
        const statuses = json.providers || [];
        this.lastHealthSnapshot = statuses;

        for (const status of statuses) {
          const entry = this.providers.get(status.name);
          if (entry) {
            entry.healthy = status.healthy;
            entry.baseUrl = status.baseUrl;
          }
        }
        return statuses;
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      console.warn('[ProviderRegistry] Health check failed:', err);
      return this.lastHealthSnapshot;
    }
  }

  getHealthSnapshot(): ProviderHealth[] {
    return this.lastHealthSnapshot;
  }

  async getStream(
    animeTitle: string,
    episode: number,
    preferredProvider?: string | null,
  ): Promise<StreamResolutionResult> {
    const triedProviders: ProviderAttemptLog[] = [];

    // Order providers: preferred first if specified, otherwise priority order.
    // Unhealthy providers marked dead by health check are skipped unless explicitly selected.
    const sorted = Array.from(this.providers.values()).sort((a, b) => {
      if (preferredProvider) {
        if (a.adapter.name === preferredProvider) return -1;
        if (b.adapter.name === preferredProvider) return 1;
      }
      return a.adapter.priority - b.adapter.priority;
    });

    const candidates = sorted.filter(
      (entry) => entry.healthy || entry.adapter.name === preferredProvider,
    );

    // If all were marked dead, give healthy-priority rotation one fresh pass rather than refusing
    const queue = candidates.length > 0 ? candidates : sorted;

    for (const entry of queue) {
      const start = performance.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

      try {
        const payload = await entry.adapter.fetchStream(
          animeTitle,
          episode,
          controller.signal,
        );
        const durationMs = Math.round(performance.now() - start);

        if (payload && payload.sources.length > 0) {
          console.info(
            `[ProviderRegistry] Stream resolved via "${entry.adapter.name}" in ${durationMs}ms`,
          );
          triedProviders.push({
            provider: entry.adapter.name,
            success: true,
            durationMs,
          });
          return {
            provider: entry.adapter.name,
            sources: payload.sources,
            subtitles: payload.subtitles,
            downloadUrl: payload.downloadUrl,
            triedProviders,
          };
        }

        triedProviders.push({
          provider: entry.adapter.name,
          success: false,
          durationMs,
          error: 'Episode atau stream tidak ditemukan',
        });
      } catch (err) {
        const durationMs = Math.round(performance.now() - start);
        const message =
          err instanceof Error
            ? err.name === 'AbortError'
              ? 'Timeout 8 detik'
              : err.message
            : 'Gagal menghubungi provider';
        triedProviders.push({
          provider: entry.adapter.name,
          success: false,
          durationMs,
          error: message,
        });
      } finally {
        clearTimeout(timer);
      }
    }

    return {
      provider: 'none',
      sources: [],
      subtitles: [],
      downloadUrl: null,
      triedProviders,
    };
  }
}

export const providerRegistry = new ProviderRegistry();

const makeHealthCheck = (providerName: string) => async (): Promise<boolean> => {
  const list = await providerRegistry.runHealthChecks();
  return list.find((p) => p.name === providerName)?.healthy ?? false;
};

providerRegistry.register('anipy', '/api/proxy/json?provider=anipy', makeHealthCheck('anipy'), anipyProvider);
providerRegistry.register('consumet', '/api/proxy/json?provider=consumet', makeHealthCheck('consumet'), consumetProvider);
providerRegistry.register('wajik', '/api/proxy/json?provider=wajik', makeHealthCheck('wajik'), wajikProvider);
providerRegistry.register('kumanime', '/api/proxy/json?provider=kumanime', makeHealthCheck('kumanime'), kumanimeProvider);
