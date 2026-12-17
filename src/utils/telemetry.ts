// Optional Privacy-Friendly Analytics & Error Telemetry (Zero extra dependencies, strictly offline-safe)
// Disabled automatically when env variables are empty, or when playing in Local/Hotspot offline mode.

import { isNative } from './mobile';

let analyticsLoaded = false;
let sentryInitialized = false;

interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
}

function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  try {
    const url = new URL(dsn.trim());
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!publicKey || !projectId) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      publicKey,
    };
  } catch {
    return null;
  }
}

/**
 * Loads optional Cloudflare Web Analytics or Umami script ONLY if configured and NOT in local offline mode.
 */
export function initOptionalAnalytics(isLocalMode: boolean): void {
  if (analyticsLoaded || isLocalMode || isNative) return;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const scriptUrl = (import.meta.env.VITE_ANALYTICS_SCRIPT_URL as string | undefined)?.trim();
  if (!scriptUrl) return;

  try {
    analyticsLoaded = true;
    const script = document.createElement('script');
    script.defer = true;
    script.src = scriptUrl;

    const websiteId = (import.meta.env.VITE_ANALYTICS_WEBSITE_ID as string | undefined)?.trim();
    if (websiteId) {
      script.setAttribute('data-website-id', websiteId);
    }

    const cfToken = (import.meta.env.VITE_CF_BEACON_TOKEN as string | undefined)?.trim();
    if (cfToken) {
      script.setAttribute('data-cf-beacon', JSON.stringify({ token: cfToken }));
    }

    script.onerror = () => {
      // Never crash if analytics script is blocked by adblockers or offline
    };

    document.head.appendChild(script);
  } catch {
    // Silent fallback
  }
}

/**
 * Registers lightweight optional Sentry error reporting if VITE_SENTRY_DSN is configured.
 * Completely disabled when DSN is blank, and fails silently when offline or unreachable.
 */
export function initOptionalSentry(): void {
  if (sentryInitialized || typeof window === 'undefined') return;

  const rawDsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();
  if (!rawDsn) return;

  const parsed = parseSentryDsn(rawDsn);
  if (!parsed) return;

  sentryInitialized = true;

  const sendEvent = (type: string, message: string, stack?: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      // Do not send telemetry while offline or inside local LAN room sessions
      if (window.sessionStorage.getItem('br_active_mode') === 'local') return;

      const eventId = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}${Math.random()}`).replace(/-/g, '').slice(0, 32);
      const envelopeHeader = JSON.stringify({
        event_id: eventId,
        sent_at: new Date().toISOString(),
        dsn: rawDsn,
      });
      const itemHeader = JSON.stringify({ type: 'event' });
      const payload = JSON.stringify({
        event_id: eventId,
        timestamp: Date.now() / 1000,
        platform: 'javascript',
        level: 'error',
        environment: import.meta.env.MODE || 'production',
        exception: {
          values: [
            {
              type,
              value: message.slice(0, 500),
              stacktrace: stack ? { frames: [{ filename: stack.slice(0, 800) }] } : undefined,
            },
          ],
        },
      });

      fetch(parsed.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-sentry-envelope',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}`,
        },
        body: `${envelopeHeader}\n${itemHeader}\n${payload}`,
        keepalive: true,
      }).catch(() => {
        // Silent fail when offline or Sentry is unreachable
      });
    } catch {
      // Never throw inside error reporter
    }
  };

  window.addEventListener('error', (ev) => {
    sendEvent('Error', ev.message || 'Unhandled window error', ev.error?.stack);
  });

  window.addEventListener('unhandledrejection', (ev) => {
    const reason = ev.reason instanceof Error ? ev.reason.message : String(ev.reason || 'Unhandled rejection');
    const stack = ev.reason instanceof Error ? ev.reason.stack : undefined;
    sendEvent('UnhandledRejection', reason, stack);
  });
}
