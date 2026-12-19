# npm Downloads

> npm registry download statistics API. useful for package popularity and usage trends.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.npmjs.org`

## Operations

1. NpmDownloadsLastDay
> `GET` /downloads/point/last-day/{package}
> Get npm download count for a package for the last day.
2. NpmDownloadsLastWeek
> `GET` /downloads/point/last-week/{package}
> Get npm download count for a package for the last week.
3. NpmDownloadsLastMonth
> `GET` /downloads/point/last-month/{package}
> Get npm download count for a package for the last month.

## Authentication
```
type: none
```
