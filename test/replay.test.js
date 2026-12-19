import {test} from 'node:test';
import {sample,parseCSV} from '../src/data.js';
import {momentum,buyAndHold} from '../src/strategies.js';
import {replay} from '../src/engine.js';
import {constrain} from '../src/risk.js';

function ok(value) { if (!value) throw Error('Assertion failed'); }
function near(a,b) { if (!(Math.abs(a-b)<1e-8)) throw Error(a+' != '+b); }
function same(a,b) { ok(JSON.stringify(a)===JSON.stringify(b)); }
function rejects(f) {
  try { f(); } catch (e) { if (e instanceof Error) return; throw e; }
  throw Error('Expected rejection');
}
const free = {initial:1000,maxWeight:1,exposure:1,feeBps:0,slipBps:0};
const bars = (...pairs) => pairs.map(([open,close],i) =>
  ({date:'2025-01-0'+(i+1),prices:{A:{open,close}}}));
const gap = bars([10,10],[20,25],[15,12]);

test('signals execute at the following open and hold to last close',()=>{
  const r = replay(gap,buyAndHold,free);
  near(r.curve[0].equity,1000);
  near(r.trades[0].price,20);
  near(r.trades[0].qty,50);
  near(r.curve[1].equity,1250);
  near(r.summary.final,600);
  near(r.summary.maxDrawdown,0.52);
  near(r.summary.totalReturn,-0.4);
  ok(r.trades.length===1 && r.trades[0].signalDate<r.trades[0].date);
});
test('round trip with gap, commissions and adverse prices',()=>{
  const r=replay(gap,({index})=>index?{}:{A:0.5},{...free,feeBps:100,slipBps:100});
  near(r.trades[0].price,20.2);
  near(r.trades[1].price,14.85);
  near(r.summary.final,1000-25*20.2*1.01+25*14.85*0.99);
  near(r.summary.costs,875-r.summary.final);
  near(r.curve.at(-1).units.A,0);
});
test('buy costs cannot create debt',()=>{
  const r=replay(gap,buyAndHold,{...free,feeBps:100,slipBps:100});
  near(r.trades[0].qty,1000/(20*1.01**2));
  near(r.curve[1].cash,0);
});
test('clip before scaling and leave unused weight in cash',()=>{
  const target=constrain({A:2,B:0.5},['A','B'],{maxWeight:0.5,exposure:0.8});
  same(target,{A:0.4,B:0.4});
  near(replay(gap,buyAndHold,{...free,maxWeight:0.3}).curve[1].cash,700);
});
test('sell first even if purchase appears first alphabetically',()=>{
  const rows=sample(3);
  const r=replay(rows,({index})=>index?{ALTO:1}:{COVE:1},free);
  same(r.trades.map(t=>t.symbol),['COVE','COVE','ALTO']);
  near(r.curve[2].units.COVE,0);
  near(r.curve[2].cash,0);
});
test('no future lookup and no negative indexing into unavailable history',()=>{
  for (const k of [-1,1,0.5]) rejects(()=>replay(gap,({close})=>close('A',k)));
});
test('changing a future price leaves the prefix intact',()=>{
  const rows=sample(90);
  const a=replay(rows,momentum(5));
  rows[65].prices.ALTO.close*=4;
  const b=replay(rows,momentum(5));
  same(a.curve.slice(0,65),b.curve.slice(0,65));
  const before=t=>t.date<rows[65].date;
  same(a.trades.filter(before),b.trades.filter(before));
});
test('warmup and falling prices stay in cash',()=>{
  near(replay(gap,momentum(2),free).summary.fills,0);
  near(replay(bars([4,3],[3,2],[2,1]),momentum(1),free).summary.final,1000);
});
test('reject unknown symbols, shorts, malformed decisions and invalid limits',()=>{
  for (const x of [{X:1},{A:-1},{A:NaN},[],undefined,Infinity,new Map()])
    rejects(()=>replay(gap,()=>x));
  for (const opts of [{initial:0},{feeBps:-1},{slipBps:Infinity},{exposure:2},{fees:0}])
    rejects(()=>replay(gap,buyAndHold,opts));
  rejects(()=>momentum(0));
});
test('CSV schema, duplicates, calendar and universe checks',()=>{
  const header='date,symbol,open,close\n';
  const first='2025-02-01,A,1,2\n';
  ok(parseCSV(header+first+'2025-02-02,A,1,1').length===2);
  for (const line of [first,'2025-01-01,A,1,1','2025-02-30,A,1,2','2025-02-02,B,1,1',
      '2025-02-02,A,NaN,1','2025-02-02,A,0,2','2025-02-02,A,1,2,3'])
    rejects(()=>parseCSV(header+first+line));
});
test('sample is deterministic and replay does not mutate data',()=>{
  const rows=sample();
  const result=replay(rows,momentum());
  same(rows,sample());
  same(result,replay(sample(),momentum()));
  near(result.summary.final,107171.63096281403);
});
test('cash plus positions reconcile across multiple paths',()=>{
  for(let seed=0;seed<25;seed++){
    const rows=sample(125,seed);
    const {curve,trades}=replay(rows,momentum(8),{feeBps:20,slipBps:15});
    let cash=100000;
    curve.forEach(({date,equity,units,cash:balance},i)=>{
      for(const t of trades.filter(t=>t.date===date)) cash-=t.price*t.qty+t.commission;
      near(balance,cash);
      ok(balance>=0 && Object.values(units).every(q=>q>=0));
      near(equity,balance+Object.entries(units).reduce((n,[s,q])=>n+q*rows[i].prices[s].close,0));
    });
  }
});
