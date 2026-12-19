export function value(book, bars, field) {
  return Object.entries(book.units).reduce((n,[s,q]) => n+q*bars[s][field], book.cash);
}

// Model the opening auction as one price. Fractional shares, no volume limits.
export function execute(book, row, order, config) {
  const nav = value(book,row.prices,'open');
  const fee = config.feeBps/10000, slip = config.slipBps/10000;
  const buys = [], fills = [];
  let needed = 0;

  function fill(symbol, qty) {
    if (qty === 0) return;
    const open = row.prices[symbol].open;
    const price = open*(1+Math.sign(qty)*slip);
    const commission = Math.abs(qty)*price*fee;
    book.cash -= qty*price+commission;
    book.units[symbol] += qty;
    fills.push({signalDate:order.date,date:row.date,symbol,qty,open,price,
                commission,slippage:Math.abs(qty)*open*slip});
  }

  // Size all deltas against the same pre-trade NAV. Fund purchases with sales first.
  for (const [s, weight] of Object.entries(order.target)) {
    const open = row.prices[s].open;
    const qty = weight*nav/open-book.units[s];
    if (qty<0) fill(s,qty);
    if (qty>0) {
      buys.push([s,qty]);
      needed += qty*open*(1+slip)*(1+fee);
    }
  }
  const scale = needed ? Math.min(1,book.cash/needed) : 0;
  for (const [s,q] of buys) fill(s,q*scale);
  if (!Number.isFinite(book.cash) || book.cash < -1e-10*nav ||
      Object.values(book.units).some(q => q<0 || !Number.isFinite(q)))
    throw Error('Invalid account state');
  book.cash = Math.max(0,book.cash);
  return fills;
}
