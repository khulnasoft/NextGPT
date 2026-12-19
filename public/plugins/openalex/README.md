# OpenAlex

> OpenAlex API for scholarly works, authors, and sources.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.openalex.org`

## Operations

1. OpenAlexSearchWorks
> `GET` /works
> Search scholarly works (papers, books, datasets). input should be a search query.
2. OpenAlexGetWork
> `GET` /works/{id}
> Get a single work by ID or DOI.
3. OpenAlexSearchAuthors
> `GET` /authors
> Search researchers/authors by name or affiliation.
4. OpenAlexSearchSources
> `GET` /sources
> Search journals, conferences, and repositories (sources).

## Authentication
```
type: none
```
