# Forecast

A small, reproducible portfolio simulator for studying how trading costs and execution timing change a strategy. Pure JavaScript, no installation step, no network, no brokerage connection.

**[Kai’s profile](profile/)** · [Download the interactive lab](https://github.com/Kai19334/Forecast/raw/refs/heads/main/profile/index.html) · [Strategy code](src/strategies.js) · [Tests](test/replay.test.js)

Open the downloaded HTML in a browser. Switch between English and Chinese, adjust the lookback and costs, or export a full JSON ledger. With everything else fixed, move the fee from 3 to 50 bp and watch the momentum result change from +7.17% to −8.20% on the fictional path below.

## Reproduce an experiment

Use Node.js 20 or newer. Run these commands from the repository root.

```sh
npm test
npm run demo
node cli.js examples/prices.csv 2
node cli.js - 20 report.json
```

The arguments are a CSV path (or `-` for the built-in series), lookback in sessions, and an optional new output filename. The JSON record includes input prices, settings, daily cash, positions, drawdowns and individual fills for both portfolios. Existing reports are never overwritten.

## One experiment, two portfolios

Both start with 100,000 units. The active strategy ranks positive close-to-close returns over 20 sessions and equally weights up to two names each day. With one qualifying name, the 50% cap leaves half the account in cash. The baseline buys all names at equal weights on the second open and holds. It starts earlier, including the active strategy's warmup. Both use the same cost model and target limits.

| Default synthetic run | Momentum | Buy and hold |
| --- | ---: | ---: |
| Closing equity | 107,171.63 | 96,006.25 |
| Maximum drawdown | 7.75% | 7.82% |
| Fees and slippage | 2,643.03 | 72.01 |
| Fills | 354 | 3 |

These numbers are regression fixtures from **fictional** weekday prices, seed 19334, 252 sessions. The generator deliberately alternates trends. The comparison illustrates the simulator, with no evidence of a live trading edge.

## Build your own strategy

```js
import {sample} from './src/data.js';
import {replay} from './src/engine.js';

function weekly({index, symbols, close}) {
  if (index < 5 || index % 5 !== 0) return null;
  const s = symbols[0];
  return close(s) > close(s, 5) ? {[s]: 0.4} : {};
}
console.log(replay(sample(), weekly, {feeBps: 4}).summary);
```

Return `null` to do nothing, `{}` to exit, or a complete target map. Unmentioned symbols receive zero weight. Strategy code is trusted and runs in process. Use the supplied history accessor to keep decisions causal.

## Research contract

| Module | Responsibility |
| --- | --- |
| [Data](src/data.js) | Strict CSV, unique observations, ordered sessions and a constant universe |
| [Signals](src/strategies.js) | Read through the current close only. Ties use sorted symbols |
| [Risk](src/risk.js) | Reject shorts and invalid weights. Clip each target to 50%, then scale gross exposure to at most 90% |
| [Execution](src/execution.js) | Size at next open using pre-trade equity, sell first, scale buys to available cash |
| [Engine](src/engine.js) | Mark at each close, track peak-to-trough loss, retain fills and account snapshots |

The simulation assumes fractional shares, immediate fills at the observed open plus 5 basis points of adverse slippage, and a 3 bp commission on each fill. One bp is 0.01%. Targets apply before costs and can drift with prices. Turnover sums absolute traded value at raw opens divided by each opening portfolio value, counting both sides. Final positions are marked at the last close without liquidation.

After editing the core modules, run `node scripts/sync-profile.js` to refresh the embedded engine in the standalone page. The browser checks exercise both languages, the chart, fees and reset.

## 中文开发笔记

从 [五天样本](examples/prices.csv) 开始。CSV 使用 UTF-8，表头固定为 `date,symbol,open,close`，日期递增，每天每个标的各一行。代码以大写英文字母开头。价格为正数，不支持带引号的列。请自行统一复权口径与交易日。缺失标的会报错，整天缺失需要对照日历另行检查。

想验证一个新想法，先改 [策略函数](src/strategies.js)，再用手算例子检查成交日期、现金和持仓。默认参数下，只有一个标的入选时，目标仓位最多 50%。不限制换手次数，细小调仓也会记录。

接下来优先做三件事。

- [ ] 加入分段样本外评估，把参数选择和最终评估区间隔开。
- [ ] 增加 Python 数据适配器，处理复权、停牌、退市和历史成分股。
- [ ] 在独立的模拟撮合模块里实现交易单位、成交量约束和部分成交。

当前模型未处理分红、税费、冲击成本、借贷、交易所规则和真实流动性。此仓库只用于研究与教学。
