# Brave Search

> Brave Search API. useful for when you need to answer questions about current events or find web pages, news, images.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.search.brave.com/res/v1`

## Operations

1. BraveWebSearch
> `GET` /web/search
> Search the web for pages and documents. useful for current events and general questions. input should be a search query.
2. BraveNewsSearch
> `GET` /news/search
> Search for news articles. useful for current events and recent news.
3. BraveImageSearch
> `GET` /images/search
> Search for images. returns image urls and metadata.
4. BraveVideoSearch
> `GET` /videos/search
> Search for videos.
5. BraveSearchSuggest
> `GET` /suggest/search
> Get search query suggestions/autocomplete for a partial query.

## Authentication
```
type: custom
header: X-Subscription-Token
token: Brave API key from https://brave.com/search/api/
```
