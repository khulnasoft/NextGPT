# Hacker News

> Hacker News Firebase API. useful for tech news, trending stories, and discussions.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://hacker-news.firebaseio.com/v0`

## Operations

1. HNTopStories
> `GET` /topstories.json
> Get IDs of the current top stories on Hacker News, ordered by rank. use getItem with each ID to fetch story details.
2. HNNewStories
> `GET` /newstories.json
> Get IDs of the newest stories on Hacker News. use getItem with each ID to fetch story details.
3. HNBestStories
> `GET` /beststories.json
> Get IDs of the best stories on Hacker News. use getItem with each ID to fetch story details.
4. HNAskStories
> `GET` /askstories.json
> Get IDs of Ask HN stories on Hacker News. use getItem with each ID to fetch story details.
5. HNShowStories
> `GET` /showstories.json
> Get IDs of Show HN stories on Hacker News. use getItem with each ID to fetch story details.
6. HNGetItem
> `GET` /item/{id}.json
> Get a story, comment, job, or poll by ID. stories include title, url, score, and descendants (comment count).
7. HNGetUser
> `GET` /user/{id}.json
> Get a Hacker News user profile by username.
8. HNUpdates
> `GET` /updates.json
> Get IDs of items and users that have changed recently.

## Authentication
```
type: none
```
