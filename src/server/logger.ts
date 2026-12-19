// Server-side debug logging for route handlers and provider adapters.
// Request paths, params, and headers can contain sensitive data, so info-level
// logging is opt-in via NEXTGPT_DEBUG or DEBUG instead of always-on console.log.
const enabled = !!process.env.NEXTGPT_DEBUG || !!process.env.DEBUG;

export function serverLog(...args: unknown[]) {
  if (enabled) {
    console.log(...args);
  }
}
