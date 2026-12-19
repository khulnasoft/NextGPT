# Wikipedia

> Wikipedia REST API. useful for encyclopedic lookups, definitions, and factual questions.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://en.wikipedia.org`

## Operations

1. WikipediaPageSummary
> `GET` /api/rest_v1/page/summary/{title}
> Get a summary of a Wikipedia article by title. useful for definitions and factual lookups.
2. WikipediaRandomSummary
> `GET` /api/rest_v1/page/random/summary
> Get a summary of a random Wikipedia article.
3. WikipediaSearch
> `GET` /w/rest.php/v1/search/page
> Full-text search across Wikipedia articles. input should be a search query.

## Authentication
```
type: none
```
