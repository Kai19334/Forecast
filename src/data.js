// One complete cross-section per day. Gaps are allowed between sessions.
export function validate(rows) {
  if (!Array.isArray(rows) || rows.length < 2) throw Error('Need at least two sessions');
  const symbols = Object.keys(rows[0].prices).sort();
  if (!symbols.length || symbols.some(s => !/^[A-Z][A-Z0-9._-]{0,19}$/.test(s)))
    throw Error('Invalid or missing symbol');
  let last = '';
  for (const {date, prices} of rows) {
    const d = new Date(date);
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(+d) || d.toISOString().slice(0,10) !== date || date <= last)
      throw Error('Invalid or unordered session: ' + date);
    if (Object.keys(prices).sort().join() !== symbols.join()) throw Error('Universe changed: ' + date);
    for (const s of symbols) for (const k of ['open','close']) {
      const value = prices[s][k];
      if (!Number.isFinite(value) || value <= 0) throw Error('Invalid ' + k + ': ' + date + ' ' + s);
    }
    last = date;
  }
  return symbols;
}

// Deliberately narrow CSV dialect: plain, unquoted columns with decimal prices.
export function parseCSV(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  if (head !== 'date,symbol,open,close') throw Error('Expected date,symbol,open,close');
  const rows = [];
  for (const [i, line] of lines.entries()) {
    const fields = line.split(',').map(v => v.trim());
    const [date,symbol,open,close] = fields;
    if (fields.length !== 4 || ![open, close].every(p => /^\d+(\.\d+)?$/.test(p)))
      throw Error('Malformed row ' + (i+2));
    if (rows.at(-1)?.date !== date) rows.push({date,prices:Object.create(null)});
    const prices = rows.at(-1).prices;
    if (Object.hasOwn(prices,symbol)) throw Error('Duplicate ' + date + ' ' + symbol);
    prices[symbol] = {open:Number(open),close:Number(close)};
  }
  validate(rows);
  return rows;
}

// Fictional prices with alternating trends. No exchange calendar or market feed.
export function sample(count=252, seed=19334) {
  if (!Number.isInteger(count) || count<2 || count>10000 || !Number.isInteger(seed))
    throw Error('Invalid sample parameters');
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 2**32);
  const levels = [100,80,120], rows = [];
  const day = new Date('2025-01-06T00:00:00Z');
  while (rows.length < count) {
    if (day.getUTCDay() % 6 !== 0) {
      const prices = {};
      ['ALTO','BRIO','COVE'].forEach((s,j) => {
        const drift = 0.0024*Math.sin(rows.length/18+j*2.1);
        const open = levels[j] * Math.exp((random()-0.5)*0.014);
        const close = open * Math.exp(drift+(random()-0.5)*0.031);
        prices[s] = {open,close};
        levels[j] = close;
      });
      rows.push({date:day.toISOString().slice(0,10),prices});
    }
    day.setUTCDate(day.getUTCDate()+1);
  }
  return rows;
}
