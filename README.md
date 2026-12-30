# Steady Tide

[![make.fun · predicted-crypto-week-02](https://make.fun/badge/predicted-crypto-week-02.svg)](https://make.fun/bounty/predicted-crypto-week-02?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)
[![rank](https://make.fun/badge/predicted-crypto-week-02/163-spw/steady-tide/rank.svg)](https://make.fun/bounty/predicted-crypto-week-02/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)
[![reward](https://make.fun/badge/predicted-crypto-week-02/163-spw/steady-tide/reward.svg)](https://make.fun/bounty/predicted-crypto-week-02?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-week-02)

Spot-only trend-following paper-trading bot for the make.fun
predicted-crypto-week-02 race on predicted.gg.

- BTC-USD (max 18% of equity) and ETH-USD (max 10%), long or flat, no leverage, no perps.
- Hourly EMA trend filter (12 vs 48) on Kraken public prices, volatility-scaled sizing.
- Neutral trend holds a small carry position; downtrend goes flat; -3% drawdown guard flattens all.
- 0.5% rebalance band keeps turnover (and variance) low for MPPM(gamma=10) scoring.
- `main.ts` is the offline sandbox entrypoint copying `PREDICTED.json` to `/output`.
- Live bot: `CT_API_KEY=... RACE_COMMIT8=... node node/bot.mjs` (keys stay in local env, never committed).
