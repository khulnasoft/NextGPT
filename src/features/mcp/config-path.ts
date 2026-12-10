import { existsSync } from "fs";
import os from "os";
import path from "path";

// MCP config is user-editable runtime state, so it must not depend on the
// process working directory (which differs between `next dev`, `next start`,
// standalone servers and Tauri). Resolution order:
//   1. MCP_CONFIG_PATH env var (absolute path recommended)
//   2. Legacy location `<cwd>/app/mcp/mcp_config.json`, but only when the file
//      already exists, so configs created by earlier versions keep working
//   3. Per-user config dir: %APPDATA%/nextgpt on Windows, otherwise
//      $XDG_CONFIG_HOME/nextgpt (default ~/.config/nextgpt)
export function resolveMcpConfigPath(): string {
  const override = process.env.MCP_CONFIG_PATH;
  if (override) {
    return path.isAbsolute(override)
      ? override
      : path.join(process.cwd(), override);
  }

  const legacyPath = path.join(process.cwd(), "app", "mcp", "mcp_config.json");
  try {
    if (existsSync(legacyPath)) {
      return legacyPath;
    }
  } catch {
    // Fall through to the default location.
  }

  const configHome =
    process.platform === "win32"
      ? process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming")
      : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");

  return path.join(configHome, "nextgpt", "mcp_config.json");
}
