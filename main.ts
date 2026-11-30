import { runBars, type BuyInput, type OrderInput, type SellInput } from './vendor/makefun-bars.ts';

interface EmaSleeve {
  readonly fastSpan: number;
  readonly slowSpan: number;
  fast: number;
  slow: number;
  prevFast: number;
  prevSlow: number;
  sumFast: number;
  sumSlow: number;
  active: number;
  cooldown: number;
}

const SYMBOL = 'CBBTC';
const EMA_SPANS: readonly [number, number][] = [
  [28, 112],
  [36, 144],
  [48, 192],
];
const DONCHIAN_WINDOW = 120;
const ENTER_BPS = 15;
const EXIT_BPS = -5;
const FAST_BREAK_BPS = -18;
const BASE_SLICE_USDC = 110;
const EXIT_SLICE_MULT = 2.0;
const DEADBAND_BPS = 140;
const REF_DEPTH_USDC = 650_000;
const MAX_TARGET_WEIGHT = 0.996;
const BUY_MAX_SLIPPAGE_BPS = 100;
const SELL_MAX_SLIPPAGE_BPS = 120;

const emaSleeves: EmaSleeve[] = EMA_SPANS.map(([fastSpan, slowSpan]) => ({
  fastSpan,
  slowSpan,
  fast: 0,
  slow: 0,
  prevFast: 0,
  prevSlow: 0,
  sumFast: 0,
  sumSlow: 0,
  active: 0,
  cooldown: 0,
}));

const bodyHighs: number[] = [];
const bodyLows: number[] = [];
let donchianActive = 0;
let seenBars = 0;
let impulseFast = 0;
let impulseSlow = 0;
let filledTrades = 0;
let barIntervalMs = 60_000;
let windowEndCloseMs = 0;

await runBars({
  onHello(state): void {
    barIntervalMs = state.hello.bar_interval === '1m' ? 60_000 : state.hello.bar_interval === '1h' ? 3_600_000 : 86_400_000;
    windowEndCloseMs = state.hello.first_close_ms + (state.warmupBars + 1439) * barIntervalMs;
  },
  onBatch(state, batch): OrderInput[] {
    for (const fill of batch.fills) {
      if (fill.status === 'filled') filledTrades += 1;
    }
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return [];

    const open = Number(bar.o);
    const close = Number(bar.c);
    const closeDepthUsdc = Number(bar.c_depth[0] ?? bar.o_depth[0]) / 1e6;

    seenBars += 1;
    bodyHighs.push(open > close ? open : close);
    bodyLows.push(open < close ? open : close);
    if (bodyHighs.length > DONCHIAN_WINDOW + 4) {
      bodyHighs.shift();
      bodyLows.shift();
    }

    impulseFast = seenBars === 1 ? close : impulseFast + (close - impulseFast) * (2 / 9);
    impulseSlow = seenBars === 1 ? close : impulseSlow + (close - impulseSlow) * (2 / 25);
    const impulseBps = (impulseFast / impulseSlow - 1) * 10_000;

    const estOneWayCostBps = 6 + (BASE_SLICE_USDC / Math.max(150_000, closeDepthUsdc)) * 10_000;
    const dynamicEnterBps = ENTER_BPS + Math.max(0, estOneWayCostBps - 8.5);

    let activeSleeves = 0;
    for (const s of emaSleeves) {
      s.prevFast = s.fast;
      s.prevSlow = s.slow;
      if (seenBars <= s.fastSpan) {
        s.sumFast += close;
        s.fast = s.sumFast / seenBars;
      } else {
        s.fast += (close - s.fast) * (2 / (s.fastSpan + 1));
      }
      if (seenBars <= s.slowSpan) {
        s.sumSlow += close;
        s.slow = s.sumSlow / seenBars;
      } else {
        s.slow += (close - s.slow) * (2 / (s.slowSpan + 1));
      }

      if (s.cooldown > 0) s.cooldown -= 1;
      if (seenBars >= 60) {
        const spreadBps = (s.fast / s.slow - 1) * 10_000;
        if (s.active === 0) {
          if (s.cooldown === 0 && spreadBps >= dynamicEnterBps && close >= s.fast && s.fast > s.prevFast && s.slow >= s.prevSlow) {
            s.active = 1;
          }
        } else if (spreadBps <= EXIT_BPS || (impulseBps <= FAST_BREAK_BPS && close < s.slow)) {
          s.active = 0;
          s.cooldown = 6;
        }
      }
      activeSleeves += s.active;
    }

    if (seenBars >= DONCHIAN_WINDOW) {
      let channelHigh = -Infinity;
      let channelLow = Infinity;
      for (let i = bodyHighs.length - DONCHIAN_WINDOW; i < bodyHighs.length; i++) {
        const hi = bodyHighs[i]!;
        const lo = bodyLows[i]!;
        if (hi > channelHigh) channelHigh = hi;
        if (lo < channelLow) channelLow = lo;
      }
      const channelRangeBps = (channelHigh / channelLow - 1) * 10_000;
      const channelPos = channelHigh > channelLow ? (close - channelLow) / (channelHigh - channelLow) : 0.5;
      if (donchianActive === 0) {
        if (channelPos >= 0.80 && channelRangeBps >= 40 && impulseBps >= 4) {
          donchianActive = 1;
        }
      } else if (channelPos <= 0.38) {
        donchianActive = 0;
      }
    }
    activeSleeves += donchianActive;

    if (state.warmingUp) return [];

    const barsRemaining = windowEndCloseMs > 0 ? Math.round((windowEndCloseMs - batch.t) / barIntervalMs) : 999;
    if (barsRemaining <= 0) return [];

    const heldQty = state.positions.get(SYMBOL)?.qty ?? 0n;
    const minNotional = BigInt(state.hello.fees.min_notional_quote_units);

    if (filledTrades === 0 && heldQty === 0n && barsRemaining >= 2 && barsRemaining <= 6 && state.cash >= minNotional) {
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: minNotional, max_slippage_bps: 200 }];
    }

    let targetWeight = (activeSleeves / (emaSleeves.length + 1)) * MAX_TARGET_WEIGHT;
    if (barsRemaining <= 5) {
      const taper = Math.max(0, (barsRemaining - 1) / 5);
      targetWeight *= taper;
    }

    const equityUnits = Number(state.equity);
    const investedUnits = Number(state.value(SYMBOL, heldQty));
    const minTradeUnits = Math.max(Number(minNotional), (equityUnits * DEADBAND_BPS) / 10_000);
    const sliceCapUnits = BASE_SLICE_USDC * 1e6 * Math.sqrt(Math.max(0.2, closeDepthUsdc / REF_DEPTH_USDC));

    const gapUnits = equityUnits * targetWeight - investedUnits;
    if (gapUnits >= minTradeUnits) {
      const room = state.weightRoom(SYMBOL);
      const maxSpend = state.cash < room ? state.cash : room;
      const desired = BigInt(Math.round(Math.min(gapUnits, sliceCapUnits)));
      const spend = desired < maxSpend ? desired : maxSpend;
      if (spend >= minNotional) {
        const order: BuyInput = {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: spend,
          max_slippage_bps: BUY_MAX_SLIPPAGE_BPS,
        };
        return [order];
      }
    } else if (-gapUnits >= minTradeUnits && heldQty > 0n) {
      const exitCapUnits = sliceCapUnits * EXIT_SLICE_MULT;
      const sellUnits = Math.min(-gapUnits, investedUnits, exitCapUnits);
      const rawQty = (heldQty * BigInt(Math.round(sellUnits))) / BigInt(Math.max(1, Math.round(investedUnits)));
      const sellAll =
        (targetWeight === 0 && investedUnits <= exitCapUnits * 1.15) ||
        (targetWeight === 0 && rawQty < heldQty && state.value(SYMBOL, heldQty - rawQty) < minNotional * 2n);
      const sellQty = sellAll ? heldQty : rawQty;
      if (sellQty > 0n && (sellQty === heldQty || state.value(SYMBOL, sellQty) >= minNotional)) {
        const order: SellInput = {
          side: 'sell',
          symbol: SYMBOL,
          qty: sellQty,
          max_slippage_bps: SELL_MAX_SLIPPAGE_BPS,
        };
        return [order];
      }
    }

    return [];
  },
});
