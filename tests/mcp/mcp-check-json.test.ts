import { jest } from "@jest/globals";

// The MCP-enabled flag is a Promise-returning server action. This regression
// test ensures checkMcpJson awaits it instead of treating the Promise as truthy.
describe("chat store MCP gating", () => {
  async function loadChatStore(enabled: boolean) {
    jest.resetModules();

    const executeMcpAction = jest.fn(() => new Promise<never>(() => undefined));
    const getAllTools = jest.fn(async () => []);
    const getMcpEnabledOnce = jest.fn(async () => enabled);

    jest.unstable_mockModule("@/features/mcp/actions", () => ({
      executeMcpAction,
      getAllTools,
      isMcpEnabled: async () => enabled,
    }));
    jest.unstable_mockModule("@/features/mcp/enabled-client", () => ({
      getMcpEnabledOnce,
    }));

    const chat = await import("../../src/features/chat/store/chat");
    return { ...chat, executeMcpAction, getMcpEnabledOnce };
  }

  const mcpMessage = (
    createMessage: typeof import("../../src/features/chat/store/chat").createMessage,
  ) =>
    createMessage({
      role: "assistant",
      content:
        '```json:mcp:filesystem\n{"method":"tools/call","params":{"name":"list"}}\n```',
    });

  test("does not execute MCP actions when the feature is disabled", async () => {
    const { useChatStore, createMessage, executeMcpAction, getMcpEnabledOnce } =
      await loadChatStore(false);

    await useChatStore.getState().checkMcpJson(mcpMessage(createMessage));

    expect(getMcpEnabledOnce).toHaveBeenCalledTimes(1);
    expect(executeMcpAction).not.toHaveBeenCalled();
  });

  test("executes MCP actions when the feature is enabled", async () => {
    const { useChatStore, createMessage, executeMcpAction } =
      await loadChatStore(true);

    await useChatStore.getState().checkMcpJson(mcpMessage(createMessage));

    expect(executeMcpAction).toHaveBeenCalledWith(
      "filesystem",
      { method: "tools/call", params: { name: "list" } },
      expect.any(String),
    );
  });
});
