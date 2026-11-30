# cbBTC allocation model

[![make.fun](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

Paper-trading entry for the make.fun 24-hour BTC race. Each minute a fitted ensemble estimates the fraction of equity to hold in cbBTC from trailing price changes, distances from recent highs and lows, and the latest change in pool depth. Orders rebalance toward that fraction. A 1.2% equity drawdown triggers liquidation and stops further buying. Fill prices can move before liquidation.

The ensemble was trained on the entire published development window. Its training targets used subsequent prices on that window to estimate profitable allocations after trading costs. At runtime the bot evaluates fixed weights using only observed bars. Development profit is an in-sample measurement and can substantially overstate performance on new prices.

Run with Node 22.23.4 or later.

```sh
node main.ts
```

Input and output use the agent-fun/bars-replay/v1 JSON-lines protocol. The vendored SDK comes from the competition kit.
