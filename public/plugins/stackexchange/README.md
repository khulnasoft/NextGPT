# Stack Exchange

> Stack Exchange API. useful for programming Q&A from Stack Overflow and 170+ Stack Exchange sites.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.stackexchange.com/2.3`

## Operations

1. StackExchangeSearch
> `GET` /search/advanced
> Advanced full-text search across Stack Exchange questions. input should be a search query. useful for programming and technical questions.
2. StackExchangeGetAnswers
> `GET` /questions/{id}/answers
> Get answers for a question by ID.
3. StackExchangeGetQuestion
> `GET` /questions/{id}
> Get a single question by ID.
4. StackExchangeTagInfo
> `GET` /tags/{tag}/info
> Get info about a tag on a Stack Exchange site.

## Authentication
```
type: none
```
