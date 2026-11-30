import {runBars, type OrderInput} from './vendor/makefun-bars.ts';

let fast = 0;
let slow = 0;
let seen = 0;
let peak = 0;
let cooldown = 0;
let equityPeak = 0n;
let stopped = false;

await runBars({
  onBatch(state): OrderInput[] {
    const symbol = 'CBBTC';
    const close = state.close(symbol);
    if (close === null) return [];
    const price = Number(close);
    seen += 1;
    fast = seen === 1 ? price : fast + (price - fast) * 2 / 31;
    slow = seen === 1 ? price : slow + (price - slow) * 2 / 121;
    if (state.warmingUp) return [];
    if (state.equity > equityPeak) equityPeak = state.equity;
    if (state.equity * 100n < equityPeak * 85n) stopped = true;
    const holding = state.positions.get(symbol);
    if (holding) {
      peak = Math.max(peak, price);
      if (stopped || price < peak * 0.99) {
        cooldown = 30;
        peak = 0;
        return [{side:'sell', symbol, qty:holding.qty, max_slippage_bps:100}];
      }
      return [];
    }
    peak = 0;
    if (cooldown > 0) { cooldown -= 1; return []; }
    if (stopped || seen < 60 || fast < slow * 1.001 || price < fast) return [];
    const allocation = state.equity * 80n / 100n;
    const cap = state.equity * BigInt(state.hello.caps.max_weight_bps) / 10000n;
    const amount = [allocation, cap, state.cash * 99n / 100n].reduce((a,b) => a < b ? a : b);
    if (amount < BigInt(state.hello.fees.min_notional_quote_units)) return [];
    return [{side:'buy', symbol, notional_quote_units:amount, max_slippage_bps:100}];
  }
});
