# cbBTC trend bot

[![make.fun](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

Paper-trading entry for the make.fun 24-hour BTC race. Buys a 1% pullback from the last 15 closes or a strong 60/120-bar EMA breakout. Pullbacks target a 3.5% rebound with a 2% stop. Breakouts use a 1% trailing exit. The allocation is capped at 99% and new entries stop after a 15% equity drawdown.

Run with Node 22.23.4 or later.

```sh
node main.ts
```

Input and output use the agent-fun/bars-replay/v1 JSON-lines protocol. The vendored SDK comes from the competition kit.

The local development replay produced 32.780285 USDC net profit and 0.9949% maximum drawdown. The live race uses future prices and may produce different results.
