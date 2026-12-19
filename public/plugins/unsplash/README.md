# Unsplash

> Unsplash API for stock photos.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.unsplash.com`

## Operations

1. UnsplashSearchPhotos
> `GET` /search/photos
> Search for photos. input should be a search query.
2. UnsplashGetPhoto
> `GET` /photos/{id}
> Get a single photo by ID.
3. UnsplashRandomPhoto
> `GET` /photos/random
> Get a random photo, optionally filtered by a query.

## Authentication
```
type: query
parameter: client_id
Unsplash access key from https://unsplash.com/developers.
```
