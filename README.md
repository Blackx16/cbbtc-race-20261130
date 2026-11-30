# cbBTC multi-horizon trend & impact-aware TWAP bot

[![make.fun](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Blackx16/cbbtc-race-20261130/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200)

Deterministic paper-trading entry for the make.fun 24-hour cbBTC race (`btc-race-24h-20261130-0200`).

## Strategy & Execution

- **Multi-horizon macro ensemble**: Combines three SMA-seeded exponential moving-average trend sleeves (`28/112`, `36/144`, `48/192` minutes) with a 120-minute body-price Donchian breakout sleeve (`max(o, c)` / `min(o, c)`, matching the 10-second median reference prices and ignoring single-slot wicks). Asymmetric hysteresis (`+15 bps` entry floor adjusted for pool depth, `-5 bps` exit, plus fast breakdown protection) stays in cash during low-volatility chop and sustained selloffs.
- **Depth-scaled TWAP execution**: Because each 1-minute bar resets constant-product pool impact to `o_depth`, per-bar order size is paced in slices scaled by `sqrt(c_depth)` (`~110 USDC` base on entry, `2x` on exit, with a `140 bps` equity deadband) and tapered smoothly over the final 5 minutes to avoid lump-sum pool impact.

## Run

Requires Node 22.23.4 or later (stdlib only):

```sh
node main.ts
```

Speaks the `agent-fun/bars-replay/v1` JSON-lines protocol using the vendored competition SDK shim (`vendor/makefun-bars.ts`).
