use std::collections::HashMap;
use std::error::Error;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;

use futures_util::StreamExt;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use reqwest::Client;

static REQUEST_COUNTER: AtomicU32 = AtomicU32::new(0);
const STREAM_EVENT: &str = "stream-response";

#[derive(Debug, Clone, serde::Serialize)]
pub struct StreamResponse {
    request_id: u32,
    status: u16,
    status_text: String,
    headers: HashMap<String, String>,
}

#[derive(Clone, serde::Serialize)]
pub struct EndPayload {
    request_id: u32,
    status: u16,
}

#[derive(Clone, serde::Serialize)]
pub struct ChunkPayload {
    request_id: u32,
    chunk: bytes::Bytes,
}

fn build_headers(headers: HashMap<String, String>) -> Result<HeaderMap, String> {
    let mut map = HeaderMap::new();
    for (key, value) in headers {
        let name = key
            .parse::<HeaderName>()
            .map_err(|err| format!("invalid header name '{}': {}", key, err))?;
        let val = HeaderValue::from_str(&value)
            .map_err(|err| format!("invalid header value for '{}': {}", key, err))?;
        map.insert(name, val);
    }
    Ok(map)
}

#[tauri::command]
pub async fn stream_fetch(
    window: tauri::Window,
    method: String,
    url: String,
    headers: HashMap<String, String>,
    body: Vec<u8>,
) -> Result<StreamResponse, String> {
    let request_id = REQUEST_COUNTER.fetch_add(1, Ordering::SeqCst);
    let headers = build_headers(headers)?;
    let method = method
        .parse::<reqwest::Method>()
        .map_err(|err| format!("failed to parse method: {}", err))?;
    let url = url
        .parse::<reqwest::Url>()
        .map_err(|err| format!("failed to parse url: {}", err))?;

    let client = Client::builder()
        .default_headers(headers)
        .redirect(reqwest::redirect::Policy::limited(3))
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(300))
        .build()
        .map_err(|err| format!("failed to generate client: {}", err))?;

    let mut request = client.request(method.clone(), url);
    if matches!(
        method,
        reqwest::Method::POST | reqwest::Method::PUT | reqwest::Method::PATCH
    ) {
        request = request.body(bytes::Bytes::from(body));
    }

    match request.send().await {
        Ok(res) => {
            let status = res.status().as_u16();
            let status_text = res
                .status()
                .canonical_reason()
                .unwrap_or("OK")
                .to_string();
            let mut response_headers = HashMap::new();
            for (name, value) in res.headers() {
                if let Ok(value) = std::str::from_utf8(value.as_bytes()) {
                    response_headers.insert(name.as_str().to_string(), value.to_string());
                }
            }

            tauri::async_runtime::spawn(async move {
                let mut stream = res.bytes_stream();
                while let Some(chunk) = stream.next().await {
                    match chunk {
                        Ok(bytes) => {
                            if let Err(e) = window.emit(
                                STREAM_EVENT,
                                ChunkPayload {
                                    request_id,
                                    chunk: bytes,
                                },
                            ) {
                                eprintln!("Failed to emit chunk payload: {:?}", e);
                                break;
                            }
                        }
                        Err(err) => {
                            eprintln!("Error reading stream chunk: {:?}", err);
                            break;
                        }
                    }
                }
                if let Err(e) = window.emit(STREAM_EVENT, EndPayload { request_id, status: 0 }) {
                    eprintln!("Failed to emit end payload: {:?}", e);
                }
            });

            Ok(StreamResponse {
                request_id,
                status,
                status_text,
                headers: response_headers,
            })
        }
        Err(err) => {
            let error = err
                .source()
                .map(|e| e.to_string())
                .unwrap_or_else(|| err.to_string());
            eprintln!("Error response: {:?}", error);
            tauri::async_runtime::spawn(async move {
                let _ = window.emit(
                    STREAM_EVENT,
                    ChunkPayload {
                        request_id,
                        chunk: bytes::Bytes::from(error),
                    },
                );
                let _ = window.emit(STREAM_EVENT, EndPayload { request_id, status: 0 });
            });
            Ok(StreamResponse {
                request_id,
                status: 599,
                status_text: "Network Error".to_string(),
                headers: HashMap::new(),
            })
        }
    }
}

