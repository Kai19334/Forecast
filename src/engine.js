import {validate} from './data.js';
import {limits,constrain} from './risk.js';
import {execute,value} from './execution.js';

export const defaults = Object.freeze({
  initial:100000, maxWeight:0.50, exposure:0.90, feeBps:3, slipBps:5
});

export function replay(rows,strategy,options={}) {
  const symbols = Object.freeze(validate(rows));
  const config = {...defaults,...options};
  for (const k of Object.keys(options))
    if (!Object.hasOwn(defaults,k)) throw Error('Unknown option: '+k);
  limits(config);
  const book = {cash:config.initial,units:Object.fromEntries(symbols.map(s=>[s,0]))};
  const curve = [], trades = [];
  let pending = null, peak = book.cash, maxDrawdown = 0, costs = 0, turnover = 0;
  for (const [index,row] of rows.entries()) {
    if (pending) {
      const openNav = value(book,row.prices,'open');
      for (const trade of execute(book,row,pending,config)) {
        trades.push(trade);
        costs += trade.commission+trade.slippage;
        turnover += Math.abs(trade.qty)*trade.open/openNav;
      }
    }
    const equity = value(book,row.prices,'close');
    if (!(equity>0 && Number.isFinite(equity))) throw Error('Invalid closing value');
    peak = Math.max(peak,equity);
    const drawdown = 1-equity/peak;
    maxDrawdown = Math.max(maxDrawdown,drawdown);
    curve.push({date:row.date,equity,drawdown,cash:book.cash,units:{...book.units}});
    if (index === rows.length-1) break;
    const close = (symbol,lag=0) => {
      if (!symbols.includes(symbol) || !Number.isInteger(lag) || lag<0 || lag>index)
        throw Error('Price unavailable at decision time');
      return rows[index-lag].prices[symbol].close;
    };
    const requested = strategy({index,date:row.date,symbols,close});
    const target = constrain(requested,symbols,config);
    pending = target === null ? null : {date:row.date,target};
  }
  const final = curve.at(-1).equity;
  const summary = {final,totalReturn:final/config.initial-1,maxDrawdown,costs,
                   turnover,fills:trades.length};
  return {config,summary,curve,trades};
}
