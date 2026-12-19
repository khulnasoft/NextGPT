# GitHub

> GitHub REST API. useful for repository lookup, issues, pull requests, code and commits.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.github.com`

## Operations

1. GitHubSearchRepositories
> `GET` /search/repositories
> Search for GitHub repositories. input should be a search query with optional qualifiers like `language:python stars:>100`.
2. GitHubSearchIssues
> `GET` /search/issues
> Search issues and pull requests across GitHub. input should be a search query.
3. GitHubSearchCode
> `GET` /search/code
> Search code across GitHub repositories. requires authentication.
4. GitHubGetRepository
> `GET` /repos/{owner}/{repo}
> Get metadata for a GitHub repository.
5. GitHubListIssues
> `GET` /repos/{owner}/{repo}/issues
> List issues in a repository. pull requests are included; filter by labels or state.
6. GitHubGetIssue
> `GET` /repos/{owner}/{repo}/issues/{issue_number}
> Get a single issue or pull request by number.
7. GitHubListPullRequests
> `GET` /repos/{owner}/{repo}/pulls
> List pull requests in a repository.
8. GitHubGetPullRequest
> `GET` /repos/{owner}/{repo}/pulls/{pull_number}
> Get a single pull request with diff stats and merge status.
9. GitHubGetFileContents
> `GET` /repos/{owner}/{repo}/contents/{path}
> Get the contents of a file or directory in a repository. file content is base64-encoded.
10. GitHubListCommits
> `GET` /repos/{owner}/{repo}/commits
> List commits in a repository.
11. GitHubListReleases
> `GET` /repos/{owner}/{repo}/releases
> List releases in a repository.
12. GitHubGetUser
> `GET` /users/{username}
> Get a GitHub user's public profile.
13. GitHubGetRateLimit
> `GET` /rate_limit
> Get current GitHub API rate limit status.

## Authentication
```
type: bearer
token: GitHub personal access token from https://github.com/settings/tokens
```
