# Tavily

> Tavily Search API. useful for web search and extracting clean content from URLs, optimized for LLM consumption.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.tavily.com`

## Operations

1. TavilySearch
> `POST` /search
> Search the web and get LLM-optimized results with content snippets. input should be a search query.
2. TavilyExtract
> `POST` /extract
> Extract clean markdown content from one or more URLs.

## Authentication
```
type: bearer
token: Tavily API key from https://app.tavily.com
```
