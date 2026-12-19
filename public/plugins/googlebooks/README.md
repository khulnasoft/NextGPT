# Google Books

> Google Books API. useful for book search, metadata, and descriptions.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://www.googleapis.com/books/v1`

## Operations

1. GoogleBooksSearch
> `GET` /volumes
> Search for books. input should be a search query, e.g. title, author, or subject.
2. GoogleBooksGetVolume
> `GET` /volumes/{id}
> Get metadata for a single book by volume ID.

## Authentication
```
type: query
parameter: key
Optional Google API key; works without one at low volume.
```
