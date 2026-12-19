import {readFileSync,writeFileSync} from 'node:fs';
import {sample,parseCSV} from './src/data.js';
import {momentum,buyAndHold} from './src/strategies.js';
import {replay} from './src/engine.js';

const [file='-',lookback='20',output] = process.argv.slice(2);
const data = file==='-' ? sample() : parseCSV(readFileSync(file,'utf8'));
const active = replay(data,momentum(Number(lookback)));
const passive = replay(data,buyAndHold);
console.log(file==='-'?'Synthetic demo · seed 19334':'CSV · '+file);
console.table({momentum:active.summary,hold:passive.summary});
if (output) {
  const report = {lookback:Number(lookback),data,active,passive};
  writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
