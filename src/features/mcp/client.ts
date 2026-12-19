import { MCPClientLogger } from "./logger";
import type { Client as McpClient } from "@modelcontextprotocol/sdk/client/index.js";
import { ListToolsResponse, McpRequestMessage, ServerConfig } from "./types";
import { z } from "zod";
import { createRequire } from "node:module";

const logger = new MCPClientLogger();

// The MCP SDK ships dual ESM/CJS builds. Require its CJS entry points lazily
// so webpack does not bundle child_process-dependent transports into the
// server build (child_process is stubbed in next.config.mjs fallbacks).
const nodeRequire = createRequire(import.meta.url);

function loadStdioModule() {
  return nodeRequire("@modelcontextprotocol/sdk/client/stdio.js");
}

function loadClientModule() {
  return nodeRequire("@modelcontextprotocol/sdk/client/index.js");
}

export function getMcpChildEnvironment(
  configEnv?: Record<string, string>,
): Record<string, string> {
  const { getDefaultEnvironment } = loadStdioModule();
  return {
    ...getDefaultEnvironment(),
    ...(configEnv ?? {}),
  };
}

export async function createClient(
  id: string,
  config: ServerConfig,
): Promise<McpClient> {
  logger.info(`Creating client for ${id}...`);

  const { Client, StdioClientTransport } = loadClientModule();

  const transport = new StdioClientTransport({
    command: config.command,
    args: config.args,
    env: getMcpChildEnvironment(config.env),
  });

  const client = new Client(
    {
      name: `nextgpt-mcp-client-${id}`,
      version: "1.0.0",
    },
    {
      capabilities: {},
    },
  );
  await client.connect(transport);
  return client;
}

export async function removeClient(client: McpClient) {
  logger.info(`Removing client...`);
  await client.close();
}

export async function listTools(client: McpClient): Promise<ListToolsResponse> {
  return client.listTools();
}

export async function executeRequest(
  client: McpClient,
  request: McpRequestMessage,
) {
  return client.request(request, z.any());
}
