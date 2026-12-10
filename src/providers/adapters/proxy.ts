import { NextRequest, NextResponse } from "next/server";
import { getServerSideConfig } from "@/config/server";
import { resolveProxyTarget } from "./proxy-policy";

export async function handle(
  req: NextRequest,
  { params }: { params: { path: string[] } },
) {
  if (req.method === "OPTIONS") {
    return NextResponse.json({ body: "OK" }, { status: 200 });
  }

  const serverConfig = getServerSideConfig();
  const allowedHosts = serverConfig.pluginProxyAllowedHosts;
  if (allowedHosts.length === 0) {
    return NextResponse.json(
      { error: "Plugin proxy is not configured" },
      { status: 503 },
    );
  }

  const targetUrl = resolveProxyTarget(
    req.headers.get("x-base-url"),
    allowedHosts,
  );
  if (!targetUrl) {
    return NextResponse.json(
      { error: "Plugin proxy target is not allowed" },
      { status: 403 },
    );
  }

  if (
    params.path.length === 0 ||
    params.path.some((segment) => segment === "." || segment === "..")
  ) {
    return NextResponse.json(
      { error: "Invalid plugin proxy path" },
      { status: 400 },
    );
  }

  const searchParams = new URLSearchParams(req.nextUrl.searchParams);
  searchParams.delete("path");
  searchParams.delete("provider");

  const fetchUrl = new URL(targetUrl.origin);
  const basePath = targetUrl.pathname.replace(/\/+$/, "");
  const subpath = params.path.map(encodeURIComponent).join("/");
  fetchUrl.pathname = `${basePath}/${subpath}`;
  fetchUrl.search = searchParams.toString();

  const skipHeaders = [
    "connection",
    "host",
    "origin",
    "referer",
    "cookie",
    "proxy-authorization",
  ];
  const headers = new Headers(
    Array.from(req.headers.entries()).filter(([name]) => {
      const normalizedName = name.toLowerCase();
      return (
        !normalizedName.startsWith("x-") &&
        !normalizedName.startsWith("sec-") &&
        !skipHeaders.includes(normalizedName)
      );
    }),
  );

  if (targetUrl.hostname === "api.openai.com") {
    if (!serverConfig.apiKey) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 },
      );
    }
    headers.set("Authorization", `Bearer ${serverConfig.apiKey}`);
  }

  const controller = new AbortController();
  const fetchOptions: RequestInit = {
    headers,
    method: req.method,
    body: req.body,
    redirect: "manual",
    // @ts-ignore
    duplex: "half",
    signal: controller.signal,
  };

  const timeoutId = setTimeout(() => controller.abort(), 10 * 60 * 1000);

  try {
    const res = await fetch(fetchUrl, fetchOptions);
    if (res.status >= 300 && res.status < 400 && res.status !== 304) {
      await res.body?.cancel().catch(() => {});
      return NextResponse.json(
        { error: "Plugin proxy does not follow upstream redirects" },
        { status: 502 },
      );
    }

    const newHeaders = new Headers(res.headers);
    newHeaders.delete("www-authenticate");
    newHeaders.set("X-Accel-Buffering", "no");
    newHeaders.delete("content-encoding");

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: newHeaders,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
