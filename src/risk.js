export function limits({initial, maxWeight, exposure, feeBps, slipBps}) {
  if (!Number.isFinite(initial) || initial<=0) throw Error('Invalid initial cash');
  for (const n of [maxWeight, exposure])
    if (!Number.isFinite(n) || n<0 || n>1) throw Error('Limits must be in [0,1]');
  for (const n of [feeBps, slipBps])
    if (!Number.isFinite(n) || n<0 || n>=10000) throw Error('Invalid costs');
}

export function constrain(requested, symbols, config) {
  if (requested === null) return null;
  if (!requested || typeof requested !== 'object' ||
      ![Object.prototype,null].includes(Object.getPrototypeOf(requested)))
    throw Error('Expected target object or null');
  const target = Object.fromEntries(symbols.map(s => [s,0]));
  let gross = 0;
  for (const [s, weight] of Object.entries(requested)) {
    if (!symbols.includes(s) || !Number.isFinite(weight) || weight<0)
      throw Error('Invalid target: ' + s);
    target[s] = Math.min(weight,config.maxWeight);
    gross += target[s];
  }
  if (gross > config.exposure)
    for (const s of symbols) target[s] *= config.exposure/gross;
  return target;
}
