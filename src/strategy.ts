// Washout: a patient dip buyer for one asset on one-minute bars.
//
// The idea is small. Minute-to-minute BTC is mostly noise and every round trip is expensive, so the
// bot does nothing until the price has fallen hard from its recent high (a washout), waits for the
// first sign the fall has paused, then buys in slices and holds for the rebound. It leaves on a
// profit target, a stop, or when the position has been held long enough.
//
// This file holds only the decision: given the closes so far, should the bot be in or out. It keeps
// no money and sends no orders, so it can be tested on its own.

export interface WashoutParams {
  /** How many bars back the recent high is taken from. */
  lookbackBars: number;
  /** The fewest bars of history needed before any entry. */
  minHistoryBars: number;
  /** How far below the recent high (in bps) the close must be to call it a washout. */
  dropBps: number;
  /** The close must be above the close this many bars ago: the fall has paused. */
  turnBars: number;
  /** Leave when the close is this many bps above the entry close. */
  takeProfitBps: number;
  /** Leave when the close is this many bps below the entry close. */
  stopLossBps: number;
  /** Leave after holding this many bars. */
  maxHoldBars: number;
}

export const DEFAULT_PARAMS: WashoutParams = {
  lookbackBars: 240,
  minHistoryBars: 240,
  dropBps: 120,
  turnBars: 3,
  takeProfitBps: 250,
  stopLossBps: 150,
  maxHoldBars: 900,
};

export type Stance = 'out' | 'in';

/** Why the stance last changed, for the diagnostics on stderr. */
export type Reason = 'start' | 'washout' | 'take_profit' | 'stop_loss' | 'max_hold';

export class Washout {
  readonly params: WashoutParams;
  readonly closes: number[] = [];
  stance: Stance = 'out';
  reason: Reason = 'start';
  entryClose = 0;
  entryIndex = -1;

  constructor(params: WashoutParams = DEFAULT_PARAMS) {
    this.params = params;
  }

  /** Feed one bar's close and get the stance for the next bar. */
  step(close: number): Stance {
    this.closes.push(close);
    const i = this.closes.length - 1;
    if (this.stance === 'out') {
      if (this.isWashout(i)) {
        this.stance = 'in';
        this.reason = 'washout';
        this.entryClose = close;
        this.entryIndex = i;
      }
      return this.stance;
    }
    const p = this.params;
    const moveBps = (close / this.entryClose - 1) * 10_000;
    if (moveBps >= p.takeProfitBps) this.leave('take_profit');
    else if (moveBps <= -p.stopLossBps) this.leave('stop_loss');
    else if (i - this.entryIndex > p.maxHoldBars) this.leave('max_hold');
    return this.stance;
  }

  /** The highest close of the last lookbackBars bars, the latest included. */
  recentHigh(i: number): number {
    const from = Math.max(0, i - this.params.lookbackBars + 1);
    let high = this.closes[from]!;
    for (let k = from + 1; k <= i; k++) {
      const c = this.closes[k]!;
      if (c > high) high = c;
    }
    return high;
  }

  private isWashout(i: number): boolean {
    const p = this.params;
    if (i < p.minHistoryBars || i < p.turnBars) return false;
    const close = this.closes[i]!;
    const fallen = close < this.recentHigh(i) * (1 - p.dropBps / 10_000);
    const paused = close > this.closes[i - p.turnBars]!;
    return fallen && paused;
  }

  private leave(reason: Reason): void {
    this.stance = 'out';
    this.reason = reason;
  }
}
