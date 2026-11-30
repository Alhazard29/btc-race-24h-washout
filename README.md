# btc-race-24h-washout

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Alhazard29/btc-race-24h-washout/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Alhazard29/btc-race-24h-washout/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

Washout is a patient dip buyer for the make.fun 24-hour BTC race. It trades cbBTC against USDC on
one-minute bars with paper money.

Most minutes it does nothing. Minute-to-minute BTC is mostly noise, and a full round trip costs
tens of basis points in fees, slippage and price impact, so chasing small moves loses money. The
bot waits for a washout instead:

1. The close is at least 1.2% below the highest close of the last four hours.
2. The close is above the close three bars earlier, so the fall has paused.

Then it buys, a quarter of its equity per bar over four bars, because each bar's pool starts fresh
and four small trades move the price far less than one large one. It sells the same way when the
price is 2.5% above the entry, 1.5% below it, or after fifteen hours. It is flat before the window
ends. On a day with no washout it makes one tiny trade near the end, so the entry still counts as
having traded.

- `main.ts` turns the decision into orders and speaks the bars-replay protocol.
- `src/strategy.ts` holds the decision alone: in or out, from the closes so far.
- `vendor/makefun-bars.ts` is the kit's protocol shim, unchanged.

The bot reads no clock, no environment, no files and no network. The same bars always give the same
orders.

## Run it

```sh
node cli/makefun.mjs grade-local --kit . --bot /path/to/btc-race-24h-washout --driver process
```

Run that from inside the competition kit, on Node 22.18 or later. The grader itself runs
`node /bot/main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4zhb3zrh&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
