# YouTube Data API

> YouTube Data API v3 for video search, details, channels, and playlists.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://www.googleapis.com/youtube/v3`

## Operations

1. YouTubeSearch
> `GET` /search
> Search for YouTube videos. input should be a search query.
2. YouTubeGetVideos
> `GET` /videos
> Get video details (title, statistics, content details) for up to 50 video IDs, comma-separated.
3. YouTubeGetChannels
> `GET` /channels
> Get channel details by channel IDs (comma-separated) or a username.
4. YouTubeGetPlaylistItems
> `GET` /playlistItems
> Get items in a YouTube playlist.

## Authentication
```
type: query
parameter: key
Google API key from Google Cloud Console with YouTube Data API v3 enabled.
```
