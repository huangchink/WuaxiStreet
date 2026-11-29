import { SYMBOLS } from '../src/engine.ts';

// Cache complete sessions together, including when multiple browsers visit at once.
export function closingReader(key, request = fetch, clock = Date.now) {
  let cached = null, nextCheck = 0, pending;
  const eastern = new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York',
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', hourCycle:'h23'});
  async function refresh() {
    const now = clock();
    const f = Object.fromEntries(eastern.formatToParts(now).map(p => [p.type,p.value]));
    const today = Date.UTC(+f.year,+f.month-1,+f.day);
    // After 16:00 ET even an early-close session is complete.
    for (let i = +f.hour >= 16 ? 0 : 1; i < 11; i++) {
      const day = new Date(today-i*86400000), date = day.toISOString().slice(0,10);
      if (cached && date <= cached.date) break;
      if ([0,6].includes(day.getUTCDay())) continue;
      const values = await Promise.all(SYMBOLS.map(async symbol => {
        const res = await request('https://api.massive.com/v1/open-close/'+symbol+'/'+date+'?adjusted=false',
          {headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(5000),redirect:'error'});
        if (res.status === 404) return null;
        if (!res.ok) throw new Error('Daily data unavailable');
        const row = await res.json();
        return row.status === 'OK' && row.from === date && row.symbol === symbol &&
          Number.isFinite(row.close) && row.close > 0 ? row.close : null;
      }));
      if (values.every(v => v !== null)) {
        cached = {date, prices:Object.fromEntries(SYMBOLS.map((s,i)=>[s,values[i]]))};
        break;
      }
    }
  }
  return async () => {
    if (clock() >= nextCheck && !pending) {
      pending = refresh().catch(()=>{}).finally(()=>{ nextCheck=clock()+(cached?900000:60000); pending=undefined; });
    }
    await pending;
    return cached;
  };
}
