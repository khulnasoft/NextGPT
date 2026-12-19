# GNews

> GNews API for news articles. useful for current events and headlines.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://gnews.io/api/v4`

## Operations

1. GNewsSearch
> `GET` /search
> Search news articles. input should be a search query.
2. GNewsTopHeadlines
> `GET` /top-headlines
> Get top news headlines, optionally filtered by topic, language, or country.

## Authentication
```
type: query
parameter: apikey
GNews API key from https://gnews.io
```
