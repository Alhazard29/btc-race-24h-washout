// Washout: a patient dip buyer for the make.fun 24-hour BTC race.
//
// The decision (in or out) lives in src/strategy.ts. This file turns that decision into orders:
// it buys and sells in slices over several bars, because each bar's pool starts fresh and a small
// trade moves its own price far less than one large one.
//
// Run by the grader as `node /bot/main.ts`, speaking agent-fun/bars-replay/v1 on stdin and stdout.
// No clock, no randomness, no files, no network: the same bars always give the same orders.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, OrderInput } from './vendor/makefun-bars.ts';
import { Washout } from './src/strategy.ts';

const SYMBOL = 'CBBTC';
/** A position is built and unwound over this many bars. */
const SLICES = 4;
/** The most an order's fill may sit from the latest close before it is refused. */
const MAX_SLIPPAGE_BPS = 150;
/** The race window is 1,440 one-minute bars; the bot is flat before the last one. */
const WINDOW_BARS = 1440;
/** Stop buying, and start selling, this many bars before the window ends. */
const WIND_DOWN_BARS = 12;
const BAR_MS = 60_000;

const washout = new Washout();
/** The size of one sell slice, fixed when an exit starts; 0 while no exit is under way. */
let sellSlice = 0n;

function barsLeft(state: BarsState): number {
  const seen = Math.round((state.t - state.hello.first_close_ms) / BAR_MS) + 1;
  return WINDOW_BARS - seen;
}

function buySlice(state: BarsState): OrderInput[] {
  const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
  let spend = state.equity / BigInt(SLICES);
  if (spend > state.cash) spend = state.cash;
  const room = state.weightRoom(SYMBOL);
  if (spend > room) spend = room;
  if (spend < minNotional) return [];
  return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: spend, max_slippage_bps: MAX_SLIPPAGE_BPS }];
}

function sellNext(held: bigint): OrderInput[] {
  if (sellSlice === 0n) sellSlice = held / BigInt(SLICES) + 1n;
  // The last slice takes whatever is left, so no dust stays behind.
  const qty = held <= sellSlice + sellSlice / 2n ? held : sellSlice;
  return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
}

function decide(state: BarsState): OrderInput[] {
  const close = state.close(SYMBOL);
  if (close === null) return [];
  const before = washout.stance;
  const stance = washout.step(Number(close));
  if (stance !== before) console.error(`bar ${state.seq}: ${before} -> ${stance} (${washout.reason}) at ${close}`);
  if (state.warmingUp) return [];

  const held = state.positions.get(SYMBOL)?.qty ?? 0n;
  const windingDown = barsLeft(state) <= WIND_DOWN_BARS;

  if (stance === 'in' && !windingDown) {
    sellSlice = 0n;
    return buySlice(state);
  }
  if (held > 0n) return sellNext(held);
  sellSlice = 0n;
  return [];
}

await runBars({
  onBatch(state) {
    return decide(state);
  },
  onDone(state) {
    console.error(`done: equity ${state.equity}`);
  },
});
