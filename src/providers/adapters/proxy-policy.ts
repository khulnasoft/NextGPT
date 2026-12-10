function normalizeHostname(hostname: string) {
  return hostname.trim().toLowerCase().replace(/\.$/, "");
}

export function parsePluginProxyAllowedHosts(value: string | undefined) {
  return (value ?? "").split(",").map(normalizeHostname).filter(Boolean);
}

export function resolveProxyTarget(
  baseUrl: string | null,
  allowedHosts: readonly string[],
): URL | null {
  if (!baseUrl || allowedHosts.length === 0) return null;

  try {
    const target = new URL(baseUrl);
    const hostname = normalizeHostname(target.hostname);

    if (
      target.protocol !== "https:" ||
      target.username ||
      target.password ||
      target.port ||
      target.search ||
      target.hash ||
      !allowedHosts.some((host) => normalizeHostname(host) === hostname)
    ) {
      return null;
    }

    return target;
  } catch {
    return null;
  }
}
