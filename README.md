# cbBTC trend bot

[![make.fun](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

Paper-trading entry for the make.fun 24-hour BTC race. Uses 60- and 120-bar exponential moving averages to enter upward trends, an 95% allocation, a 1% trailing exit, a 30-bar cooldown, and a 15% equity drawdown stop.

Run with Node 22.23.4 or later.

```sh
node main.ts
```

Input and output use the agent-fun/bars-replay/v1 JSON-lines protocol. The vendored SDK comes from the competition kit.

The local development replay produced 16.977648 USDC net profit and 1.1146% maximum drawdown. The live race uses future prices and may produce different results.
