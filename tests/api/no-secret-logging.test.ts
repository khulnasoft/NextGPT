import { jest } from "@jest/globals";
import type { NextRequest } from "next/server";
import { ACCESS_CODE_PREFIX, ModelProvider } from "@/constants";
import { getServerSideConfig } from "../../src/config/server";
import { auth } from "../../src/server/auth";

describe("server credential logging", () => {
  const originalOpenAIKey = process.env.OPENAI_API_KEY;
  const originalHideUserApiKey = process.env.HIDE_USER_API_KEY;

  afterEach(() => {
    if (originalOpenAIKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalOpenAIKey;
    }

    if (originalHideUserApiKey === undefined) {
      delete process.env.HIDE_USER_API_KEY;
    } else {
      process.env.HIDE_USER_API_KEY = originalHideUserApiKey;
    }

    jest.restoreAllMocks();
  });

  test("server config does not log provider API keys", () => {
    const secret = "server-key-test-value";
    process.env.OPENAI_API_KEY = secret;
    const log = jest.spyOn(console, "log").mockImplementation(() => {});

    expect(getServerSideConfig().apiKey).toBe(secret);
    expect(log.mock.calls.flat().join(" ")).not.toContain(secret);
  });

  test("authorization does not log credentials or request addresses", () => {
    process.env.OPENAI_API_KEY = "server-key-test-value";
    delete process.env.HIDE_USER_API_KEY;
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    const accessCode = "access-code-test-value";
    const address = "203.0.113.42";
    const requestHeaders = new Map([
      ["authorization", `Bearer ${ACCESS_CODE_PREFIX}${accessCode}`],
      ["x-forwarded-for", address],
    ]);
    const request = {
      headers: {
        get: (name: string) => requestHeaders.get(name.toLowerCase()) ?? null,
        set: (name: string, value: string) =>
          requestHeaders.set(name.toLowerCase(), value),
      },
      nextUrl: { pathname: "/api/openai/chat" },
    } as unknown as NextRequest;

    auth(request, ModelProvider.GPT);
    expect(log.mock.calls.flat().join(" ")).not.toContain(accessCode);
    expect(log.mock.calls.flat().join(" ")).not.toContain(address);
  });
});
