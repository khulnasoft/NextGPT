// using tauri command to send request
// see src-tauri/src/stream.rs, and src-tauri/src/main.rs
// 1. invoke('stream_fetch', {url, method, headers, body}), get response with headers.
// 2. listen event: `stream-response` multi times to get body

type ResponseEvent = {
  payload: {
    request_id: number;
    status?: number;
    chunk?: number[] | Uint8Array;
  };
};

type StreamResponse = {
  request_id: number;
  status: number;
  status_text: string;
  headers: Record<string, string>;
};

function getTauri() {
  return window.__TAURI__;
}

async function toBodyBytes(
  body: RequestInit["body"],
): Promise<number[]> {
  if (body == null) return [];
  if (typeof body === "string") {
    return Array.from(new TextEncoder().encode(body));
  }
  if (body instanceof Uint8Array) {
    return Array.from(body);
  }
  if (body instanceof ArrayBuffer) {
    return Array.from(new Uint8Array(body));
  }
  if (ArrayBuffer.isView(body)) {
    return Array.from(
      new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
    );
  }
  if (body instanceof Blob) {
    return Array.from(new Uint8Array(await body.arrayBuffer()));
  }
  if (body instanceof URLSearchParams) {
    return Array.from(new TextEncoder().encode(body.toString()));
  }
  console.warn("[tauri stream] unsupported body type, sending empty body");
  return [];
}

export function fetch(
  url: RequestInfo | URL,
  options?: RequestInit,
): Promise<Response> {
  const tauri = getTauri();
  if (!tauri) {
    return window.fetch(url, options);
  }
  const urlString =
    typeof url === "string" ? url : url instanceof URL ? url.href : url.url;

  const {
    signal,
    method = "GET",
    headers: _headers = {},
    body,
  } = options || {};

  if (signal?.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }

  let unlisten: (() => void) | undefined;
  let requestId = -1;
  const ts = new TransformStream<Uint8Array>();
  const writer = ts.writable.getWriter();
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    if (unlisten) {
      unlisten();
      unlisten = undefined;
    }
    writer.ready
      .then(() => writer.close())
      .catch(() => undefined);
  };

  const onAbort = () => close();
  if (signal) {
    signal.addEventListener("abort", onAbort, { once: true });
  }

  const listenPromise = tauri.event
    .listen("stream-response", (e: ResponseEvent) => {
      const { request_id: rid, chunk, status } = e?.payload || {};
      if (requestId < 0 || request_id_mismatch(rid, requestId)) {
        return;
      }
      if (chunk) {
        const bytes =
          chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
        writer.ready
          .then(() => writer.write(bytes))
          .catch(() => undefined);
      } else if (status === 0) {
        close();
      }
    })
    .then((u: () => void) => {
      unlisten = u;
      if (closed) {
        u();
        unlisten = undefined;
      }
    });

  const headers: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7",
    "User-Agent": navigator.userAgent,
  };
  for (const [key, value] of new Headers(_headers || {})) {
    headers[key] = value;
  }

  return toBodyBytes(body)
    .then((bodyBytes) =>
      tauri.invoke("stream_fetch", {
        method: method.toUpperCase(),
        url: urlString,
        headers,
        body: bodyBytes,
      }),
    )
    .then(async (res: StreamResponse) => {
      requestId = res.request_id;
      await listenPromise;
      const response = new Response(ts.readable, {
        status: res.status,
        statusText: res.status_text,
        headers: res.headers,
      });
      if (res.status >= 300) {
        setTimeout(close, 100);
      }
      return response;
    })
    .catch((e) => {
      console.error("[tauri stream] error", e);
      close();
      return new Response("", {
        status: 599,
        statusText: "Tauri Stream Error",
      });
    });
}

function request_id_mismatch(rid: number, requestId: number) {
  return rid !== requestId;
}
