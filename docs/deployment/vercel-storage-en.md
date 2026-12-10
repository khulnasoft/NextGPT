# Vercel Storage chat-log sync

NextGPT can keep its browser-local chat backup in Vercel Storage. Credentials stay
on the server; the browser only calls `/api/storage/kv` or `/api/storage/blob`.

## Provision

Log in and link the project first:

```bash
vercel login
vercel link
```

### Vercel KV (Upstash Redis, Marketplace)

```bash
make vercel-storage-kv
```

This runs `vercel install upstash`, connects the resource to the linked project,
and pulls `KV_REST_API_URL` / `KV_REST_API_TOKEN` into `.env.local`.

### Vercel Blob

```bash
make vercel-storage-blob
```

This runs `vercel storage create <name> --type blob --access private`, connects
the store, and pulls `BLOB_READ_WRITE_TOKEN` into `.env.local`. Use
`bash scripts/vercel-storage.sh blob my-backups` to choose the store name.

## Configure the app

1. In Settings → Sync, select `VercelKv` or `VercelBlob`.
2. Set a backup name (namespace). The default is `chatgpt-next-web`.
3. Set a strong `VERCEL_STORAGE_ACCESS_KEY` in the deployment environment, then
   enter the same value in the Access Key field. The server rejects requests if
   the key is missing or does not match; Vercel Blob/KV sync remains unavailable
   until both sides are configured.
4. Click Check Connection, then Sync.

`KV_REST_API_URL` / `KV_REST_API_TOKEN` and `UPSTASH_REDIS_REST_URL` /
`UPSTASH_REDIS_REST_TOKEN` are equivalent. Blob also works with `BLOB_STORE_ID`
plus a Vercel OIDC token (`VERCEL_OIDC_TOKEN`) instead of a static token.

## Notes

- Vercel KV values are split into 500 KB chunks, matching the existing Upstash
  sync behavior.
- Only one private Blob object (`<namespace>`) is written per backup.
- Keys must match `[A-Za-z0-9_./-]`, be at most 128 characters, and contain no
  `..` sequences.
- `vercel storage create` only creates Blob and Global Config stores. Databases
  such as Redis/Postgres must be provisioned with `vercel install`.
