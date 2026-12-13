import {
  DEFAULT_MCP_CONFIG,
  ListToolsResponse,
  McpConfigData,
  McpRequestMessage,
  ServerConfig,
  ServerStatusResponse,
} from "./types";

// Static export (the Tauri desktop build) has no server runtime, so server
// actions and the Node APIs behind MCP are unavailable. next.config.mjs replaces
// `@/features/mcp/actions` with this module for that build, keeping the client
// bundle buildable while reporting the feature as disabled.

const DISABLED_MESSAGE =
  "MCP is not available in the desktop app (static export)";

function disabled(): never {
  throw new Error(DISABLED_MESSAGE);
}

export async function getClientsStatus(
  _accessCode: string,
): Promise<Record<string, ServerStatusResponse>> {
  return {};
}

export async function getClientTools(
  _clientId: string,
  _accessCode: string,
): Promise<ListToolsResponse | null> {
  return null;
}

export async function getAvailableClientsCount(
  _accessCode: string,
): Promise<number> {
  return 0;
}

export async function getAllTools(_accessCode: string): Promise<
  Array<{
    clientId: string;
    tools: ListToolsResponse | null;
  }>
> {
  return [];
}

export async function initializeMcpSystem(
  _accessCode: string,
): Promise<McpConfigData> {
  return DEFAULT_MCP_CONFIG;
}

export async function addMcpServer(
  _clientId: string,
  _config: ServerConfig,
  _accessCode: string,
): Promise<McpConfigData> {
  disabled();
}

export async function pauseMcpServer(
  _clientId: string,
  _accessCode: string,
): Promise<McpConfigData> {
  disabled();
}

export async function resumeMcpServer(
  _clientId: string,
  _accessCode: string,
): Promise<void> {
  disabled();
}

export async function removeMcpServer(
  _clientId: string,
  _accessCode: string,
): Promise<McpConfigData> {
  disabled();
}

export async function restartAllClients(
  _accessCode: string,
): Promise<McpConfigData> {
  disabled();
}

export async function executeMcpAction(
  _clientId: string,
  _request: McpRequestMessage,
  _accessCode: string,
): Promise<unknown> {
  disabled();
}

export async function getMcpConfigFromFile(
  _accessCode: string,
): Promise<McpConfigData> {
  return DEFAULT_MCP_CONFIG;
}

export async function isMcpEnabled(): Promise<boolean> {
  return false;
}
