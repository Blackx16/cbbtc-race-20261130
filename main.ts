import {readFileSync} from 'node:fs';
import {runBars, type OrderInput} from './vendor/makefun-bars.ts';

type TreeNode = [feature: number, threshold: number, left: number, right: number, weight: number];
type Model = {base: number, scale: number, trees: TreeNode[][]};
const model: Model = JSON.parse(readFileSync(new URL('./allocation.json', import.meta.url), 'utf8'));
const closes: number[] = [];
let previousDepth = 0;
let highEquity = 0n;
let stopped = false;

function allocation(features: number[]): number {
  let estimate = model.base;
  for (const tree of model.trees) {
    let node = tree[0];
    while (node[0] >= 0) node = tree[features[node[0]] <= node[1] ? node[2] : node[3]];
    estimate += node[4];
  }
  return Math.max(0, Math.min(1, (estimate - 0.5) * model.scale + 0.5));
}

await runBars({
  onBatch(state, batch): OrderInput[] {
    const symbol = 'CBBTC';
    const bar = batch.bars.find(b => b.symbol === symbol);
    if (!bar) return [];
    const close = Number(bar.c);
    const depth = Number(bar.o_depth[0]) / 1e6;
    closes.push(close);
    if (closes.length > 121) closes.shift();
    const features: number[] = [];
    for (const span of [1, 3, 8, 20, 50, 120]) {
      const window = closes.slice(-span - 1);
      for (const reference of [window[0], Math.max(...window), Math.min(...window)]) {
        features.push(10000 * (close / reference - 1));
      }
    }
    features.push(10000 * (close / Number(bar.o) - 1), 10000 * (depth / (previousDepth || depth) - 1));
    previousDepth = depth;
    if (state.warmingUp) return [];
    if (state.equity > highEquity) highEquity = state.equity;
    if (state.equity * 1000n <= highEquity * 988n) stopped = true;
    const fraction = stopped ? 0 : allocation(features);
    const qty = state.positions.get(symbol)?.qty ?? 0n;
    const invested = state.value(symbol, qty);
    const target = BigInt(Math.round(Number(state.equity) * fraction));
    const minimum = BigInt(state.hello.fees.min_notional_quote_units);
    if (target > invested) {
      const requested = target - invested;
      const amount = requested < state.cash ? requested : state.cash;
      if (amount >= minimum) return [{symbol, side:'buy', notional_quote_units:amount, max_slippage_bps:100}];
    } else if (qty > 0n && (target === 0n || invested - target >= minimum)) {
      const sell = target === 0n ? qty : qty * (invested - target) / invested;
      if (sell > 0n) return [{symbol, side:'sell', qty:sell, max_slippage_bps:100}];
    }
    return [];
  },
});
