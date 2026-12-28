import {
  exact, pct, usd, wordy, cents, placeName, monthName, quarterName, joined, longDate,
} from './lib.js';
import {
  series, accounts, workday, minWageYear, minutes, industryRate, classShares, reserveLayers, nationalIncome, federalReceipts, peak, deflate,
  perThousand, WAGE_PRICES, percentOf, prisonRates, worldShares, lawsInForce, perResidents,
} from './calc.js';
import {
  HIST, COAL, COAL_NOW, MIN_WAGE, TIMELINE, INDUSTRY_LABELS, SOURCES, POP, ORDER, ABROAD,
} from './facts.js';

const last = (map) => {
  const year = Math.max(...map.keys());
  return [year, map.get(year)];
};
const fold = (n) => (n >= 10 ? `${Math.round(n)}` : `${Number(n.toFixed(1))}`);
const one = (n) => Number(n.toFixed(1));
const once = (...items) => [...new Set(items)];
const share = (ratio) => pct(ratio);

const hours = (snap) => {
  const [y0, h0] = HIST.hoursRees.rows[0];
  const [y1, h1] = last(series(snap, 'CEU3000000007'));
  return `The average manufacturing week was ${one(h0)} hours in ${y0} and ${one(h1)} hours in ${y1}`;
};

const division = (snap) => {
  const acc = accounts(snap).at(-1);
  const h = series(snap, 'CEU3000000007').get(acc.year);
  const d = workday(h, acc.rate);
  return `Of a ${one(h)}-hour manufacturing week in ${acc.year}, ${d.necessary.toFixed(1)} hours match wages and ${d.surplus.toFixed(1)} match surplus value`;
};

const surplus = (snap) => {
  const acc = accounts(snap).at(-1);
  return `Nonfinancial corporations had ${cents(acc.rate)} of surplus value per dollar of variable capital in ${acc.year}`;
};

export const industryRates = (snap) => {
  const { years, rows } = snap.industries;
  return rows.filter((r) => r.depth === 1).map((r) => ({
    label: INDUSTRY_LABELS[r.label] ?? r.label, r, rates: years.map((y) => industryRate(snap, r, y)),
  })).filter((x) => x.rates.at(-1));
};

const industries = (snap) => {
  const year = snap.industries.years.at(-1);
  const ranked = industryRates(snap).map((x) => ({ label: x.label, v: x.rates.at(-1).rate }));
  const hi = peak(ranked, 'v');
  const lo = peak(ranked, 'v', 'min');
  return `The rate in ${year} was highest in ${hi.label.toLowerCase()}, at ${cents(hi.v)} of surplus value per dollar of variable capital, and lowest in ${lo.label.toLowerCase()}, at ${cents(lo.v)}`;
};

export const realEarnings = (snap) => {
  const ahe = series(snap, 'CEU0500000008');
  const cpi = series(snap, WAGE_PRICES);
  const to = Math.max(...[...ahe.keys()].filter((y) => cpi.has(y)));
  return [...ahe].filter(([y]) => cpi.has(y)).sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, nominal: v, v: deflate(v, cpi.get(year), cpi.get(to)), to }));
};

const productivity = (snap) => {
  const out = series(snap, 'PRS85006093');
  const pay = realEarnings(snap).filter((r) => out.has(r.year));
  const [a, b] = [pay[0], pay.at(-1)];
  return `Output per hour in ${b.year} was ${fold(out.get(b.year) / out.get(a.year))} times its ${a.year} level. Real hourly earnings of production and nonsupervisory workers were ${fold(b.v / a.v)} times their ${a.year} level`;
};

const wages = (snap) => {
  const rows = realEarnings(snap);
  const now = rows.at(-1);
  return `In ${now.year} dollars, production and nonsupervisory workers earned ${cents(rows[0].v)} an hour in ${rows[0].year} and ${cents(now.v)} in ${now.year}`;
};

export const realMinimum = (snap) => {
  const cpi = series(snap, WAGE_PRICES);
  const [to, now] = last(cpi);
  return [...cpi.keys()].sort((a, b) => a - b).map((year) => ({ year, nominal: minWageYear(MIN_WAGE, year) }))
    .filter((r) => r.nominal !== null).map((r) => ({ ...r, real: deflate(r.nominal, cpi.get(r.year), now), to }));
};

const minimum = (snap) => {
  const rows = realMinimum(snap);
  const top = peak(rows, 'real');
  const now = rows.at(-1);
  return `The federal minimum wage was highest in ${top.year}, at ${cents(top.real)} in ${now.year} dollars. It is now ${cents(now.nominal)}`;
};

const spread = (snap) => {
  const [year, p90] = last(series(snap, 'LEU0252911500'));
  return `The 90th percentile of weekly earnings was ${one(p90 / series(snap, 'LEU0252911200').get(year))} times the 10th in ${year}`;
};

const basket = (snap) => {
  const eggs = series(snap, 'APU0000708111');
  const ahe = series(snap, 'CEU0500000008');
  const years = [...eggs.keys()].filter((y) => ahe.has(y));
  const [a, b] = [Math.min(...years), Math.max(...years)];
  const m = (y) => minutes(eggs.get(y), ahe.get(y)).toFixed(1);
  return `A dozen eggs cost ${m(a)} minutes of work in ${a} and ${m(b)} minutes in ${b}`;
};

const canal = () => {
  const rows = HIST.erie.rows.filter((r) => r[1] !== null);
  return `Laborers on the Erie Canal were paid ${cents(rows[0][1])} a day in ${rows[0][0]} and ${cents(rows.at(-1)[1])} in ${rows.at(-1)[0]}`;
};

const composition = (snap) => {
  const acc = accounts(snap).at(-1);
  return `Nonfinancial corporations had ${cents(acc.composition)} of constant capital per dollar of variable capital in ${acc.year}`;
};

const profit = (snap) => {
  const rows = accounts(snap).filter((r) => r.profit !== null);
  const hi = peak(rows, 'profit');
  const lo = peak(rows, 'profit', 'min');
  const now = rows.at(-1);
  return `The rate of profit was ${share(now.profit)} in ${now.year}. It was highest in ${hi.year}, at ${share(hi.profit)}, and lowest in ${lo.year}, at ${share(lo.profit)}`;
};

const concentration = (snap) => {
  const y = snap.firms.years.at(-1);
  return `The ${exact(y.topFirms)} firms with 10,000 or more employees had ${share(y.topEmp / y.emp)} of private-sector workers in ${y.year}`;
};

const finance = (snap) => {
  const [year, fin] = last(series(snap, 'A587RC'));
  return `Financial corporations had ${share(fin / series(snap, 'A445RC').get(year))} of domestic corporate profits in ${year}`;
};

const unemployment = (snap) => {
  const top = HIST.unemployment.rows.reduce((a, b) => (b[2] > a[2] ? b : a));
  const now = snap.bls.LNU04000000.latest;
  return `The unemployment rate was ${one(top[2])}% in ${top[0]} and ${one(now.value)}% in ${monthName(now.period)} ${now.year}`;
};

const layers = (snap) => {
  const r = reserveLayers(snap).at(-1);
  return `In ${r.year}, ${wordy(r.total * 1000)} people were unemployed, part time for economic reasons or marginally attached to the labor force`;
};

const duration = (snap) => {
  const [year, long] = last(series(snap, 'LNU03008636'));
  return `Of the unemployed in ${year}, ${share(long / series(snap, 'LNU03000000').get(year))} had looked for work for 27 weeks or more`;
};

const klass = (snap) => {
  const rows = classShares(snap);
  return `Wage and salary workers were ${share(rows[0].wage)} of the employed in ${rows[0].year} and ${share(rows.at(-1).wage)} in ${rows.at(-1).year}`;
};

const enslaved = () => {
  const row = HIST.laborForce.rows.filter((r) => r[3] !== null).at(-1);
  return `In ${row[0]}, ${exact(row[3] * 1000)} of ${exact(row[1] * 1000)} workers were enslaved, or ${share(row[3] / row[1])}`;
};

const income = (snap) => {
  const r = nationalIncome(snap).at(-1);
  const part = (k) => share(r.parts.find((p) => p.key === k).share);
  return `Compensation was ${part('comp')} of national income in ${r.year}. That includes ${share(r.workers)} for production and nonsupervisory workers. Corporate profits were ${part('profits')}`;
};

const households = (snap) => {
  const r = snap.income.at(-1);
  return `The top fifth of households received ${one(r.shares[4])}% of income in ${r.year}, and the bottom fifth received ${one(r.shares[0])}%`;
};

const wealth = (snap) => {
  const q = snap.wealth.quarters.at(-1);
  const top = (m) => share(q[m].TopPt1 + q[m].RemainingTop1);
  return `The top 1% held ${top('Net worth')} of net worth and ${top('Corporate equities and mutual fund shares')} of corporate equities and fund shares in ${quarterName(q.date)}`;
};

const taxes = (snap) => {
  const rows = federalReceipts(snap);
  const corp = (r) => share(r.parts.find((p) => p.key === 'corporate').share);
  return `Corporate income taxes were ${corp(rows[0])} of federal receipts in ${rows[0].year} and ${corp(rows.at(-1))} in ${rows.at(-1).year}`;
};

const unions = (snap) => {
  const [year, rate] = last(series(snap, 'LUU0204899600'));
  const top = HIST.unions.rows.filter((r) => r[2] !== null).reduce((a, b) => (b[2] > a[2] ? b : a));
  return `Union members were ${one(top[2])}% of nonfarm employment in ${top[0]} and ${one(rate)}% of wage and salary workers in ${year}`;
};

const strikes = (snap) => {
  const m = series(snap, 'WSU100');
  const [year, n] = last(m);
  const top = peak([...m].map(([y, v]) => ({ y, v })), 'v');
  return `The number of major work stoppages that began in the year was ${exact(top.v)} in ${top.y} and ${exact(n)} in ${year}`;
};

const issues = () => {
  const rows = HIST.stoppagesByIssue.rows.filter((r) => r[0] <= 1905);
  const total = rows.reduce((n, r) => n + r[1], 0);
  return `From ${rows[0][0]} to ${rows.at(-1)[0]}, ${share(rows.reduce((n, r) => n + r[2], 0) / total)} of stoppages were over wages and hours`;
};

const injury = () => {
  const top = COAL.reduce((a, b) => (b[2] > a[2] ? b : a));
  const now = COAL.at(-1);
  return `Coal mining had ${exact(top[2])} deaths in ${top[0]} and ${exact(now[2])} in ${now[0]}. There were ${exact(COAL_NOW.deaths)} from ${COAL_NOW.from} to ${COAL_NOW.to} ${COAL_NOW.year}`;
};

const fatal = (snap) => {
  const [year, n] = last(series(snap, 'FAU00X00000080N00').size ? series(snap, 'FAU00X00000080N00') : series(snap, 'FWU00X00000080N00'));
  return `There were ${exact(n)} fatal work injuries in ${year}`;
};

const lobbying = (snap) => {
  const l = snap.lobbying;
  const total = (side) => l.orgs.filter((o) => o.side === side).reduce((n, o) => n + o.dollars, 0);
  return `The business groups listed here reported ${usd(total('business'))} in lobbying in ${l.year}, and the unions listed here reported ${usd(total('labor'))}`;
};

const exportOfCapital = (snap) => {
  const all = series(snap, 'A051RC');
  const dom = series(snap, 'A445RC');
  const rows = [...all.keys()].filter((y) => dom.has(y) && all.get(y) > 0).sort((a, b) => a - b).map((y) => [y, (all.get(y) - dom.get(y)) / all.get(y)]);
  const [y0, v0] = rows[0];
  const [y1, v1] = rows.at(-1);
  return `Profits from the rest of the world were ${share(v0)} of all corporate profits in ${y0} and ${share(v1)} in ${y1}`;
};

export const armsTotals = () => {
  const { columns, rows } = ABROAD.arms;
  return columns.slice(1, -1).map((label, i) => ({ label, value: rows.reduce((n, r) => n + r[i + 1], 0) }));
};

const affiliates = () => {
  const [year, workers, part] = ABROAD.affiliates.rows.at(-1);
  return `Majority-owned foreign affiliates of U.S. multinationals had ${fold(workers)} million workers in ${year}, or ${one(part)}% of the multinationals' worldwide employment`;
};

export const CLAIMS = [['FL264194005'], ['FL264090005'], ['LM263192101', 'FL263192305']];

const claims = (snap) => {
  const [ours, theirs] = CLAIMS.map((ids) => percentOf(snap, ids, 'A191RC'));
  const [y0, a0] = ours[0];
  const [y1, a1] = ours.at(-1);
  return `U.S. claims on the rest of the world were ${share(a0 / 100)} of GDP in ${y0} and ${share(a1 / 100)} in ${y1}. Foreign claims on the U.S. were ${share(theirs[0][1] / 100)} and ${share(theirs.at(-1)[1] / 100)}`;
};

const world = (snap) => {
  const s = worldShares(snap, 'NY.GDP.MKTP.CD');
  const ends = (c) => [s[c][0], s[c].at(-1)];
  const [[y0, u0], [y1, u1]] = ends('USA');
  const [[, c0], [, c1]] = ends('CHN');
  return `The U.S. share of world GDP was ${share(u0 / 100)} in ${y0} and ${share(u1 / 100)} in ${y1}. China's share was ${share(c0 / 100)} and ${share(c1 / 100)}`;
};

const rentier = (snap) => {
  const [year, v] = percentOf(snap, ['A064RC', 'B703RC', 'A048RC'], 'A065RC').at(-1);
  const pay = series(snap, 'A034RC').get(year) / series(snap, 'A065RC').get(year);
  return `Interest, dividends and rent were ${share(v / 100)} of personal income in ${year}, and wages and salaries were ${share(pay)}`;
};

export const rtwYears = (until = 0) => {
  const rows = ORDER.rightToWork.rows;
  const ends = rows.map((r) => r[2]).filter((y) => y !== null);
  const to = Math.max(until, ...rows.map((r) => r[0]), ...ends);
  return Array.from({ length: to - rows[0][0] + 1 }, (_, i) => rows[0][0] + i).map((year) => ({ year, n: lawsInForce(rows, year) }));
};

const rtw = () => {
  const now = ORDER.rightToWork.rows.filter((r) => r[2] === null);
  const [census, , people, all] = ORDER.rtwShare.rows.at(-1);
  return `Right-to-work laws are in force in ${now.length} states, and ${now.filter((r) => r[0] <= 1947).length} of the laws were enacted by 1947. At the ${census} census, ${share(people / all)} of the population lived in states with such a law`;
};

const population = () => {
  const rows = POP.census.rows;
  return `The census counted ${exact(rows[0][1])} people in ${rows[0][0]} and ${exact(rows.at(-1)[1])} in ${rows.at(-1)[0]}`;
};

const nativity = (snap) => {
  const top = POP.nativity.rows.reduce((a, b) => (b[2] / b[1] > a[2] / a[1] ? b : a));
  const [year, fb] = last(series(snap, 'LNU01073395'));
  const nb = series(snap, 'LNU01073413').get(year);
  return `People born abroad were ${share(top[2] / top[1])} of the population in ${top[0]} and ${share(fb / (fb + nb))} of the civilian labor force in ${year}`;
};

const poverty = (snap) => {
  const at = (k) => snap.poverty[k].at(-1);
  const [year, black] = at('Black Alone');
  return `In ${year}, ${one(black)}% of Black people, ${one(at('Hispanic (any race)')[1])}% of Hispanic people and ${one(at('White Alone, Not Hispanic')[1])}% of non-Hispanic white people were below the poverty line`;
};

const regions = () => {
  const rows = POP.regions.rows;
  const south = (r) => share(r[3] / r[5]);
  return `The South had ${south(rows[0])} of the population in ${rows[0][0]} and ${south(rows.at(-1))} in ${rows.at(-1)[0]}`;
};

const force = (snap) => {
  const rows = percentOf(snap, ['G16008'], 'A191RC');
  const [y0, v0] = rows[0];
  const [y1, v1] = rows.at(-1);
  return `Government spending on public order and safety was ${share(v0 / 100)} of GDP in ${y0} and ${share(v1 / 100)} in ${y1}`;
};

const police = (snap) => {
  const rows = perResidents(snap, ORDER.police.rows);
  const [a, b] = [rows[0], rows.at(-1)];
  return `Local governments had ${one(a.rates[0])} police officers per 10,000 residents in ${a.year} and ${one(b.rates[0])} in ${b.year}. They had ${one(a.rates[1])} corrections employees per 10,000 residents in ${a.year} and ${one(b.rates[1])} in ${b.year}`;
};

const prisons = (snap) => {
  const rows = prisonRates(snap, ORDER.prisonsEarly.rows);
  const top = peak(rows, 'rate');
  const now = rows.at(-1);
  const r = (x) => `${Math.round(x.rate)} in ${x.year}`;
  return `The number of sentenced prisoners per 100,000 residents was ${joined(once(rows[0], top, now).map(r))}`;
};

const removals = () => {
  const rows = ORDER.removals.rows;
  const top = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  const r = (x) => `${exact(x[1])} in ${x[0]}`;
  return `The number of noncitizens removed was ${joined(once(rows[0], top, rows.at(-1)).map(r))}`;
};

export const isPartial = ([year, , lastDay]) => lastDay < `${year}-09-01`;
export const dayMonth = (date) => longDate(date).replace(/ \d{4}$/, '');

const detention = () => {
  const rows = ORDER.detention.rows;
  const lo = rows.reduce((a, b) => (b[1] < a[1] ? b : a));
  const r = (row) => `${exact(row[1])} in fiscal ${row[0]}${isPartial(row) ? ` through ${dayMonth(row[2])}` : ''}`;
  return `The average daily population in ICE detention was ${joined(once(rows[0], lo, rows.at(-1)).map(r))}`;
};

const deployments = () => {
  const rows = ORDER.deployments.rows;
  const top = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  return `The CRS list of uses of U.S. armed forces abroad has ${rows[0][1]} ${rows[0][1] === 1 ? 'entry' : 'entries'} that began in the ${rows[0][0]}s and ${top[1]} that began in the ${top[0]}s`;
};

const stationed = (snap) => {
  const t = snap.troops;
  return `In ${t.report}, ${exact(t.overseas)} active-duty military personnel were overseas. The largest numbers were in ${joined(t.countries.slice(0, 3).map(([c, n]) => `${placeName(c)} (${exact(n)})`))}`;
};

const armsShares = () => {
  const { rows } = ABROAD.armsShares;
  const at = (name) => rows.find((r) => r[0] === name);
  const us = at('United States');
  const ru = at('Russia');
  return `The United States had ${us[2]}% of the world's exports of major arms from 2021 to 2025 and ${us[1]}% from 2016 to 2020. Russia's share went from ${ru[1]}% to ${ru[2]}%`;
};

const arms = () => {
  const totals = armsTotals();
  const all = ABROAD.arms.rows.reduce((n, r) => n + r.at(-1), 0);
  const [us, ru] = totals;
  const years = ABROAD.arms.rows.map((r) => r[0]);
  return `From ${years[0]} to ${years.at(-1)}, the ${us.label} made ${usd(us.value * 1e6)} in arms transfer agreements, or ${share(us.value / all)} of the world total. ${ru.label} made ${usd(ru.value * 1e6)}`;
};

const history = () => `The timeline has ${TIMELINE.length} events from ${TIMELINE[0].date.slice(0, 4)} to ${TIMELINE.at(-1).date.slice(0, 4)}`;

export const findings = (snap) => ({
  hours: hours(snap),
  division: division(snap),
  surplus: surplus(snap),
  industries: industries(snap),
  productivity: productivity(snap),
  wages: wages(snap),
  minimum: minimum(snap),
  spread: spread(snap),
  basket: basket(snap),
  canal: canal(),
  composition: composition(snap),
  profit: profit(snap),
  concentration: concentration(snap),
  finance: finance(snap),
  export: exportOfCapital(snap),
  affiliates: affiliates(),
  claims: claims(snap),
  world: world(snap),
  rentier: rentier(snap),
  unemployment: unemployment(snap),
  layers: layers(snap),
  duration: duration(snap),
  class: klass(snap),
  population: population(),
  nativity: nativity(snap),
  poverty: poverty(snap),
  regions: regions(),
  enslaved: enslaved(),
  income: income(snap),
  households: households(snap),
  wealth: wealth(snap),
  taxes: taxes(snap),
  unions: unions(snap),
  rtw: rtw(),
  strikes: strikes(snap),
  issues: issues(),
  injury: injury(),
  fatal: fatal(snap),
  lobbying: lobbying(snap),
  force: force(snap),
  police: police(snap),
  prisons: prisons(snap),
  removals: removals(),
  detention: detention(),
  deployments: deployments(),
  stationed: stationed(snap),
  armsShares: armsShares(),
  arms: arms(),
  history: history(),
});

const byRow = (rows, i, dir = 'max') => rows.reduce((a, b) => {
  if (b[i] === null) return a;
  return (dir === 'max' ? b[i] > a[i] : b[i] < a[i]) ? b : a;
});

export const records = (snap) => {
  const out = [];
  const add = (text, src) => out.push({ text, href: SOURCES[src] });
  const idle = byRow(HIST.stoppages.rows, 3);
  add(`Work stoppages idled workers for ${exact(idle[3] * 1000)} days in ${idle[0]}, the most of any year from ${HIST.stoppages.rows.find((r) => r[3] !== null)[0]} to ${HIST.stoppages.rows.at(-1)[0]}.`, 'hsus');
  const ws = [...series(snap, 'WSU100')].map(([y, v]) => ({ y, v }));
  const wsHi = peak(ws, 'v');
  const wsLo = peak(ws, 'v', 'min');
  add(`Since ${ws[0].y}, the year with the most new major work stoppages was ${wsHi.y}, with ${exact(wsHi.v)}. The year with the fewest was ${wsLo.y}, with ${exact(wsLo.v)}.`, 'blsWs');
  const coal = byRow(COAL, 2);
  add(`In ${coal[0]}, ${exact(coal[2])} coal miners were killed, or ${perThousand(coal[2], coal[1]).toFixed(1)} per 1,000 employed. No year since ${COAL[0][0]} had more.`, 'msha');
  const zero = COAL.reduce((a, b) => (b[2] < a[2] ? b : a));
  add(`Coal mining had its fewest deaths since ${COAL[0][0]} in ${zero[0]}, with ${exact(zero[2])}.`, 'msha');
  const unemp = [...HIST.unemployment.rows.map((r) => ({ y: r[0], v: r[2] })), ...[...series(snap, 'LNU04000000')].filter(([y]) => y > 1947).map(([y, v]) => ({ y, v }))];
  const uLo = peak(unemp, 'v', 'min');
  add(`The lowest annual unemployment rate since ${unemp[0].y} was ${one(uLo.v)}%, in ${uLo.y}.`, 'hsus');
  const weeks = [...series(snap, 'LNU03008275')].map(([y, v]) => ({ y, v }));
  const wHi = peak(weeks, 'v');
  add(`The unemployed had been out of work for ${one(wHi.v)} weeks on average in ${wHi.y}, the longest since ${weeks[0].y}.`, 'blsCps');
  const mins = realMinimum(snap);
  const mLo = peak(mins.filter((r) => r.year >= 1950), 'real', 'min');
  add(`In ${mins.at(-1).year} dollars, the lowest federal minimum wage since 1950 was ${cents(mLo.real)}, in ${mLo.year}.`, 'minWage');
  const acc = accounts(snap);
  const rLo = peak(acc, 'rate', 'min');
  const rHi = peak(acc, 'rate');
  add(`Since ${acc[0].year}, the rate of surplus value of nonfinancial corporations was highest in ${rHi.year}, at ${cents(rHi.rate)}, and lowest in ${rLo.year}, at ${cents(rLo.rate)}.`, 'beaFlat');
  const short = [...HIST.hoursBls.rows.map((r) => ({ y: r[0], v: r[1] })), ...[...series(snap, 'CEU3000000007')].map(([y, v]) => ({ y, v }))];
  const sLo = peak(short, 'v', 'min');
  add(`The shortest average manufacturing week since ${short[0].y} was ${one(sLo.v)} hours, in ${sLo.y}.`, 'hsus');
  const members = byRow(HIST.unions.rows, 1);
  add(`Historical Statistics has its highest count of union members in ${members[0]}, at ${exact(members[1] * 1000)}.`, 'hsus');
  const slave = HIST.laborForce.rows.filter((r) => r[3] !== null).map((r) => ({ y: r[0], v: r[3] / r[1] }));
  const sHi = peak(slave, 'v');
  add(`In ${sHi.y}, ${pct(sHi.v)} of the labor force was enslaved, the largest share in the census years from ${slave[0].y} to ${slave.at(-1).y}.`, 'hsus');
  const q4 = snap.wealth.quarters.map((q) => ({ y: q.date, v: q['Net worth'].Bottom50 }));
  const bLo = peak(q4, 'v', 'min');
  add(`The bottom half of households held its lowest share of net worth in ${quarterName(bLo.y)}, at ${pct(bLo.v)}. The comparison uses fourth quarters and the latest quarter.`, 'dfa');
  const eggs = series(snap, 'APU0000708111');
  const ahe = series(snap, 'CEU0500000008');
  const egg = [...eggs].filter(([y]) => ahe.has(y)).map(([y, v]) => ({ y, v: minutes(v, ahe.get(y)) }));
  const eHi = peak(egg, 'v');
  add(`A dozen eggs cost the most minutes of work since ${egg[0].y} in ${eHi.y}, at ${eHi.v.toFixed(1)}.`, 'blsAp');
  const l = snap.lobbying;
  const top = l.orgs.reduce((a, b) => (b.dollars > a.dollars ? b : a));
  const union = l.orgs.filter((o) => o.side === 'labor').reduce((a, b) => (b.dollars > a.dollars ? b : a));
  add(`The largest amount of lobbying in ${l.year} among the groups listed was ${usd(top.dollars)}, by the ${top.name}. The largest by a union was ${usd(union.dollars)}, by the ${union.name}.`, 'lda');
  const firms = snap.firms.years;
  add(`Firms with 10,000 or more employees had ${pct(firms[0].topEmp / firms[0].emp)} of private-sector workers in ${firms[0].year} and ${pct(firms.at(-1).topEmp / firms.at(-1).emp)} in ${firms.at(-1).year}.`, 'bds');
  const corp = federalReceipts(snap).map((r) => ({ y: r.year, v: r.parts.find((p) => p.key === 'corporate').share }));
  const cHi = peak(corp, 'v');
  add(`Corporate income taxes made up their largest share of federal receipts since ${corp[0].y} in ${cHi.y}, at ${pct(cHi.v)}.`, 'beaFlat');
  const jail = prisonRates(snap, ORDER.prisonsEarly.rows);
  const jHi = peak(jail, 'rate');
  add(`The rate of sentenced prisoners was highest in ${jHi.year}, at ${Math.round(jHi.rate)} per 100,000 residents. The series starts in ${jail[0].year}.`, 'bjsCsat');
  const rem = ORDER.removals.rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  add(`The most noncitizens removed in one fiscal year since ${ORDER.removals.rows[0][0]} was ${exact(rem[1])}, in ${rem[0]}.`, 'dhsRemovals');
  const abroad = percentOf(snap, ['G16008'], 'A191RC').map(([y, v]) => ({ y, v }));
  const aHi = peak(abroad, 'v');
  add(`Government spending on public order and safety was its largest share of GDP since ${abroad[0].y} in ${aHi.y}, at ${Number(aHi.v.toFixed(2))}%.`, 'beaFlat');
  return out;
};
