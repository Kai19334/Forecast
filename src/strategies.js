// Return target fractions of portfolio value. Empty object = cash. null = hold.
export function momentum(window=20, picks=2) {
  if (![window,picks].every(n => Number.isSafeInteger(n) && n>0))
    throw Error('Expected positive integer window and picks');
  return ({index, symbols, close}) => {
    if (index < window) return null;
    const leaders = symbols.map(s => [s, close(s)/close(s,window)-1])
      .filter(([,score]) => score>0)
      .sort((a,b) => b[1]-a[1]).slice(0,picks);
    return Object.fromEntries(leaders.map(([s]) => [s,1/leaders.length]));
  };
}

export function buyAndHold({index, symbols}) {
  return index === 0 ? Object.fromEntries(symbols.map(s => [s,1/symbols.length])) : null;
}
