# Pexels

> Pexels API for stock photos and videos.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.pexels.com`

## Operations

1. PexelsSearchPhotos
> `GET` /v1/search
> Search for stock photos. input should be a search query.
2. PexelsCuratedPhotos
> `GET` /v1/curated
> Get Pexels' curated photo collection.
3. PexelsGetPhoto
> `GET` /v1/photos/{id}
> Get a single photo by ID.
4. PexelsSearchVideos
> `GET` /v1/videos/search
> Search for stock videos. input should be a search query.
5. PexelsGetVideo
> `GET` /v1/videos/{id}
> Get a single video by ID.

## Authentication
```
type: custom
parameter: Authorization
Pexels API key from https://www.pexels.com/api/ (sent as raw Authorization header value, no Bearer prefix).
```
