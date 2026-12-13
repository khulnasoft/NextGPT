import { isMcpEnabled } from "@/features/mcp/actions";

// The MCP feature flag is a static deployment setting, so every caller on
// the page can share one in-flight check instead of issuing a server-action
// request per component. The cache lives for the page session and is
// cleared on failure so a later caller can retry.
let pending: Promise<boolean> | undefined;

export function getMcpEnabledOnce(): Promise<boolean> {
  pending ??= isMcpEnabled().catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
