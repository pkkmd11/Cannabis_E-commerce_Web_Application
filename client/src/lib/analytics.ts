type AnalyticsData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track(name: string, data?: AnalyticsData): void | Promise<unknown>;
    };
  }
}

/** The publishing proxy supplies the tracker; it is absent in development. */
export function trackEvent(name: string, data?: AnalyticsData): void {
  if (typeof window === 'undefined') return;

  try {
    const result = window.umami?.track(name, data);
    // A blocked or failed analytics request must not affect the interaction.
    if (result) void Promise.resolve(result).catch(() => {});
  } catch {
    // Analytics must never break the app.
  }
}
