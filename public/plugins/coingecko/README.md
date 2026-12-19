# CoinGecko

> CoinGecko cryptocurrency API for prices and market data.

## Schema
[openapi.json](./openapi.json)

## Servers

`https://api.coingecko.com/api/v3`

## Operations

1. CoinGeckoSimplePrice
> `GET` /simple/price
> Get current prices for one or more coins in specified currencies.
2. CoinGeckoCoinMarkets
> `GET` /coins/markets
> Get market data for coins: price, market cap, 24h volume and price change. sorted by market cap by default.
3. CoinGeckoSearch
> `GET` /search
> Search for coins by name or symbol. returns coin IDs usable with other endpoints.
4. CoinGeckoGlobal
> `GET` /global
> Get global cryptocurrency market data: total market cap, volume, and BTC dominance.

## Authentication
```
type: none
```
