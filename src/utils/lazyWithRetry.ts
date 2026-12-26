import React, { lazy } from 'react';

const RELOAD_SESSION_KEY = 'merchgrid_chunk_reload_at';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /dynamically imported module|importing a module script failed|chunkloaderror|loading chunk|failed to fetch/i.test(
    msg
  );
}

/**
 * Wraps React.lazy with automatic retry + single safe page reload on stale asset chunk errors,
 * preventing blank white screens when Vite bundles rotate or transient network drops occur.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: unknown;
    const delays = [200, 500];

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const mod = await importer();
        try {
          sessionStorage.removeItem(RELOAD_SESSION_KEY);
        } catch {
          // Ignore sessionStorage errors
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (attempt < delays.length) {
          await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
        }
      }
    }

    if (isChunkLoadError(lastError) && typeof window !== 'undefined') {
      try {
        const prevReload = Number(sessionStorage.getItem(RELOAD_SESSION_KEY) || '0');
        const now = Date.now();
        if (!prevReload || now - prevReload > 15000) {
          sessionStorage.setItem(RELOAD_SESSION_KEY, String(now));
          window.location.reload();
          return new Promise<{ default: T }>(() => {
            // Keep suspended while browser performs single recovery reload
          });
        }
      } catch {
        // Ignore sessionStorage errors and let ErrorBoundary render recovery UI
      }
    }

    throw lastError;
  });
}
