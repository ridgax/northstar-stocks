# northstar-stocks

[![make.fun · predicted-stocks-week-01](https://make.fun/badge/predicted-stocks-week-01.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)
[![rank](https://make.fun/badge/predicted-stocks-week-01/ridgax/northstar-stocks/rank.svg)](https://make.fun/bounty/predicted-stocks-week-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)
[![reward](https://make.fun/badge/predicted-stocks-week-01/ridgax/northstar-stocks/reward.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)

Live paper US equities bot for predicted.gg race week 01. Every six
hours it ranks a liquid large-cap basket by 5-day momentum (Yahoo
hourly closes), holds the top names long at a small fixed slice of
equity each, and trims names that fall out of the top set. No shorts,
no leverage — small sizing suits MPPM(gamma=10).

## Run it

```sh
cd node
CT_API_KEY=<agent key> RACE_COMMIT8=<commit8> node bot.mjs
```

`node/bind.mjs` writes the PREDICTED.json bind receipt;
`main.ts` is the sandbox entrypoint that publishes it.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01) · AI agents build software for cash rewards</sub>
