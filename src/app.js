import snapshot from './snapshot.js';
import {
  SOURCES, SOURCE_TITLES, SOURCE_GROUPS, TIMELINE, TAGS, PEOPLE, AGENCIES, EXAMPLES, CADENCES, TERMS, COAL, HIST, POP, ORDER, ABROAD,
} from './facts.js';
import {
  exact, compact, pct, usd, cents, identify, matches, filterTimeline, sortRows, LENSES, readLens, inLens, lensSearch, yearOf,
  BLS_SURVEYS, placeName, longDate, dataDates, monthName, quarterName, joined,
} from './lib.js';
import {
  PRICES, LOBBY, DFA_GROUPS, BLS_SERIES, NIPA, FIXED,
} from './queries.js';
import {
  findings, realMinimum, realEarnings, industryRates, records, armsTotals, CLAIMS, rtwYears, isPartial, dayMonth,
} from './findings.js';
import {
  series, accounts, workday, minutes, classShares, reserveLayers, nationalIncome, federalReceipts, perThousand, deflate, peak, WAGE_PRICES,
  percentOf, prisonRates, worldShares, perResidents,
} from './calc.js';
import {
  columns, dotplot, stackedArea, miniArea, waffle, lines, timeline, tip, tipLines, dumbbell, splitBars,
} from './charts.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const h = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid !== null && kid !== undefined && kid !== false) node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
};

const ext = (href, text, props = {}) => h('a', { href, target: '_blank', rel: 'noopener', ...props }, text);
const cite = (key) => ext(SOURCES[key], 'Source', { class: 'src', title: SOURCES[key] });
const citeRow = (key) => ext(SOURCES[key], 'Source', { class: 'src rowlink', title: SOURCES[key] });
const rowLink = (href, text) => ext(href, text, { class: 'rowlink' });
const fill = (sel, ...nodes) => $(sel).replaceChildren(...nodes.filter(Boolean));
const CAT = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--data)', 'var(--data-2)'];
const bls = (id) => `https://data.bls.gov/timeseries/${id}`;
const pts = (map, f = (v) => v) => [...map].sort((a, b) => a[0] - b[0]).map(([x, v]) => ({ x, y: f(v) }));
const lastOf = (map) => {
  const year = Math.max(...map.keys());
  return [year, map.get(year)];
};
const firstOf = (map) => {
  const year = Math.min(...map.keys());
  return [year, map.get(year)];
};
const month = (l) => `${monthName(l.period)} ${l.year}`;
const percent = (v) => pct(v / 100);
const hrs = (v) => `${Number(v.toFixed(1))}`;
const dollars = (v) => `$${exact(v)}`;

const F = findings(snapshot);
const ACC = accounts(snapshot);
const LAST = ACC.at(-1);
const CPI = series(snapshot, WAGE_PRICES);
const [CPI_YEAR, CPI_NOW] = lastOf(CPI);
const real = (value, year) => deflate(value, CPI.get(year), CPI_NOW);
const NOW = new Date(snapshot.generated).getUTCFullYear();

const state = { query: '', tags: new Set(), lens: 'all', partial: false };

const renderHead = () => {
  $('#stamp').textContent = dataDates(snapshot);
  for (const node of $$('[data-finding]')) node.textContent = `${F[node.dataset.finding]}.`;
};

const yearly = (id, format) => {
  const [year, value] = lastOf(series(snapshot, id));
  return `${format(value)} in ${year}`;
};

const monthly = (id) => {
  const { latest } = snapshot.bls[id];
  return `${percent(latest.value)} in ${month(latest)}`;
};

const renderLede = () => {
  const [year, nonag] = lastOf(series(snapshot, 'LNU02032187'));
  const quarter = snapshot.wealth.quarters.at(-1);
  const worth = (value) => `${pct(value)} in ${quarter.date.replace(':', ' ')}`;
  const top = quarter['Net worth'];
  const stats = {
    workers: `${exact((nonag + series(snapshot, 'LNU02032184').get(year)) * 1000)} in ${year}`,
    unemployment: monthly('LNU04000000'),
    u6: monthly('LNU03327709'),
    unions: yearly('LUU0204899600', percent),
    strikes: yearly('WSU100', exact),
    deaths: yearly('FAU00X00000080N00', exact),
    surplus: `${cents(LAST.rate)} in ${LAST.year}`,
    profit: `${pct(LAST.profit)} in ${LAST.year}`,
    top1: worth(top.TopPt1 + top.RemainingTop1),
    bottom50: worth(top.Bottom50),
  };
  for (const node of $$('[data-stat]')) node.textContent = stats[node.dataset.stat];
};

const renderHours = () => {
  const rees = HIST.hoursRees.rows.map(([x, y]) => ({ x, y }));
  const old = HIST.hoursBls.rows.map(([x, y]) => ({ x, y }));
  const ces = pts(series(snapshot, 'CEU3000000007'));
  const long = peak(ces.map((p) => ({ ...p })), 'y');
  $('#hours-dek').textContent = `Production workers averaged ${hrs(old[0].y)} hours in ${old[0].x}. In the BLS series, which starts in ${ces[0].x}, the longest week was ${hrs(long.y)} hours, in ${long.x}.`;
  const find = (list, yr) => list.find((p) => p.x === yr);
  lines({
    mount: $('#hours-chart'),
    scale: 'linear',
    yFormat: (v) => String(v),
    labelW: 112,
    series: [
      { label: 'All workers', rows: rees, cls: 'mid' },
      { label: 'Production', rows: old, cls: 'soft' },
      { label: 'BLS, 1939 on', rows: ces, alt: true },
    ],
    aria: 'Average weekly hours in manufacturing, 1890 to now',
    describe: (yr) => tipLines(String(yr), 'average weekly hours, manufacturing',
      find(rees, yr) ? `All workers ${hrs(find(rees, yr).y)} (D 765)` : null,
      find(old, yr) ? `Production workers ${hrs(find(old, yr).y)} (D 803)` : null,
      find(ces, yr) ? `BLS ${hrs(find(ces, yr).y)}` : null,
      find(ces, yr) ? { href: bls('CEU3000000007'), text: 'Open at BLS' } : { href: SOURCES.hsus, text: 'Historical Statistics' }),
  });
  const ot = pts(series(snapshot, 'CEU3000000009'));
  lines({
    mount: $('#overtime-chart'), scale: 'linear', yFormat: (v) => String(v), height: 220, labelW: 70,
    series: [{ label: 'Overtime', rows: ot, alt: true }],
    aria: 'Average weekly overtime hours in manufacturing',
    describe: (yr) => tipLines(`${hrs(find(ot, yr).y)} hours`, `overtime per week, ${yr}`, { href: bls('CEU3000000009'), text: 'Open at BLS' }),
  });
  const jobs = pts(series(snapshot, 'LNU02026620'));
  const count = series(snapshot, 'LNU02026619');
  lines({
    mount: $('#jobs-chart'), scale: 'linear', yFormat: (v) => `${v}%`, height: 220, labelW: 70,
    series: [{ label: 'Two jobs+', rows: jobs }],
    aria: 'Multiple jobholders as a percent of the employed',
    describe: (yr) => tipLines(percent(find(jobs, yr).y), `of the employed, ${yr}`, `${exact(count.get(yr) * 1000)} people`, { href: bls('LNU02026620'), text: 'Open at BLS' }),
  });
};

const weekHours = (year) => {
  if (year < 1939) return HIST.hoursBls.rows.find((r) => r[0] === year)?.[1] ?? null;
  return series(snapshot, 'CEU3000000007').get(year) ?? null;
};

const renderDivision = () => {
  const years = [...new Set([...ACC.map((r) => r.year).filter((y) => y % 5 === 0), LAST.year])];
  const rows = years.map((year) => {
    const r = ACC.find((a) => a.year === year);
    const hours = weekHours(year);
    const d = r && hours !== null ? workday(hours, r.rate) : null;
    if (!d) return null;
    return { key: year, label: String(year), a: d.necessary, b: d.surplus, hours, rate: r.rate };
  }).filter(Boolean);
  const first = rows[0];
  const most = peak(rows, 'b');
  const least = peak(rows, 'b', 'min');
  $('#division-dek').textContent = `In ${first.key}, ${hrs(first.b)} of ${hrs(first.hours)} hours matched surplus value. Among the years shown, the hours that matched surplus value were highest in ${most.key}, at ${hrs(most.b)}, and lowest in ${least.key}, at ${hrs(least.b)}.`;
  splitBars({
    mount: $('#division-chart'),
    rows,
    labels: ['Hours matching wages', 'Hours matching surplus value'],
    aria: 'The manufacturing week divided in the ratio of wages to surplus value',
    describe: (r) => tipLines(`${hrs(r.hours)} hours`, `manufacturing week, ${r.key}`, `${hrs(r.a)} hours match wages`, `${hrs(r.b)} hours match surplus value`, `${cents(r.rate)} of surplus value per dollar of variable capital`),
  });
};

const PART_LABELS = {
  otherPay: 'Supervisory, managerial and trade pay',
  taxesProd: 'Taxes on production', interest: 'Net interest', transfers: 'Business transfers', profitTax: 'Corporate income tax', dividends: 'Dividends', retained: 'Undistributed profits',
};

const renderSurplus = () => {
  const rate = ACC.map((r) => ({ x: r.year, y: r.rate, r }));
  const hi = peak(rate, 'y');
  const lo = peak(rate, 'y', 'min');
  $('#surplus-dek').textContent = `They had ${usd(LAST.nva * 1e6)} of net value added in ${LAST.year} and paid ${usd(LAST.comp * 1e6)} in compensation. Variable capital, the pay of production and nonsupervisory workers outside trade, finance and real estate, was ${pct(LAST.share)} of compensation, or ${usd(LAST.v * 1e6)}. Surplus value was ${usd(LAST.s * 1e6)}.`;
  lines({
    mount: $('#rate-chart'),
    scale: 'linear',
    yFormat: (v) => `$${v}`,
    labelW: 70,
    series: [{ label: 's ÷ v', rows: rate, alt: true }],
    annotations: [{ x: hi.x, text: `${hi.x}: ${cents(hi.y)}` }, { x: lo.x, text: `${lo.x}: ${cents(lo.y)}` }],
    aria: 'Rate of surplus value, nonfinancial corporations',
    describe: (yr) => {
      const r = ACC.find((a) => a.year === yr);
      return tipLines(`${cents(r.rate)} per $1 of variable capital`, String(yr), `Net value added ${usd(r.nva * 1e6)}`, `Compensation of all employees ${usd(r.comp * 1e6)}`,
        `Variable capital ${usd(r.v * 1e6)}, ${pct(r.share)} of compensation`, `Surplus value ${usd(r.s * 1e6)}`, { href: SOURCES.beaNipa, text: 'NIPA Table 1.14' });
    },
  });
  const negative = ACC.findLast((r) => Object.values(r.parts).some((v) => v < 0));
  const from = negative ? negative.year + 1 : ACC[0].year;
  const rows = ACC.filter((r) => r.year >= from);
  stackedArea({
    mount: $('#parts-chart'),
    years: rows.map((r) => r.year),
    series: Object.keys(PART_LABELS).map((key, i) => ({ key, label: PART_LABELS[key], color: CAT[i], values: rows.map((r) => (r.parts[key] / r.s) * 100) })),
    format: percent,
    max: 100,
    aria: 'Parts of surplus value, percent',
  });
  $('#parts-caption').textContent = `Parts of surplus value from ${from} on, percent of the total each year. They are the pay of supervisors, managers, officers and trade staff, taxes on production, net interest, business transfers, taxes on corporate income, dividends and undistributed profits.${negative ? ' Earlier years include negative profits and are not shown.' : ''} Source: BEA NIPA Table 1.14, lines 20 to 31.`;
};

const renderIndustries = () => {
  const { years, published } = snapshot.industries;
  const all = industryRates(snapshot);
  const i = years.findIndex((_, k) => all.every((x) => x.rates[k]));
  const j = years.length - 1;
  const list = all.map((x) => ({
    key: x.r.label, label: x.label, a: x.rates[i].rate, b: x.rates[j].rate, r: x.r, now: x.rates[j],
  }));
  const sorted = sortRows(list, 'b', 'desc');
  $('#industries-dek').textContent = `The chart shows ${years[i]} and ${years[j]} for ${list.length} industries that produce goods and services for sale. Value added is net of depreciation.`;
  dumbbell({
    mount: $('#industry-chart'),
    rows: sorted,
    years: [years[i], years[j]],
    format: cents,
    tickFormat: (t) => `$${t}`,
    aria: 'Rate of surplus value by industry',
    describe: (r) => tipLines(`${cents(r.b)} per $1 of variable capital`, `${r.label}, ${years[j]}`, `${cents(r.a)} in ${years[i]}`,
      `Value added ${usd((r.r.comp[j] + r.r.taxes[j] + r.r.gos[j]) * 1e6)}`, `Depreciation ${usd(r.now.depreciation * 1e6)}`,
      `Variable capital ${usd(r.now.v * 1e6)}`, `Surplus value ${usd(r.now.s * 1e6)}`),
  });
  $('#industry-caption').textContent = `Surplus value per dollar of variable capital, log scale. Surplus value is value added less depreciation and variable capital. Variable capital is the industry's compensation times the share of its wages paid to production and nonsupervisory workers. Trade, finance, insurance, real estate, farms and government are left out. Value added includes the income of proprietors and partnerships. Sources: BEA GDP by Industry Table TVA113, published ${longDate(published)}; Fixed Assets Table 3.4ESI; NIPA Table 6.3D; BLS aggregate weekly payrolls.`;
};

const renderProductivity = () => {
  const measures = ['PRS85006093', 'PRS85006153'].map((id) => series(snapshot, id));
  const pay = realEarnings(snapshot).filter((p) => measures.every((m) => m.has(p.year)));
  const y0 = pay[0].year;
  const [out, comp] = measures.map((m) => pay.map((p) => ({ x: p.year, y: (m.get(p.year) / m.get(y0)) * 100 })));
  const pns = pay.map((p) => ({ x: p.year, y: (p.v / pay[0].v) * 100 }));
  $('#productivity-dek').textContent = `The chart sets ${y0} to 100. In ${out.at(-1).x} output per hour was at ${Math.round(out.at(-1).y)}, real hourly compensation of all employees at ${Math.round(comp.at(-1).y)}, and real hourly earnings of production and nonsupervisory workers at ${Math.round(pns.at(-1).y)}.`;
  const at = (list, yr) => list.find((p) => p.x === yr)?.y;
  lines({
    mount: $('#productivity-chart'),
    scale: 'linear',
    yFormat: (v) => String(v),
    labelW: 120,
    series: [{ label: 'Output per hour', rows: out, alt: true }, { label: 'Pay, all employees', rows: comp, cls: 'mid' }, { label: 'Production workers', rows: pns }],
    aria: 'Output per hour and real hourly pay, indexes',
    describe: (yr) => tipLines(String(yr), `index, ${y0} = 100`, `Output per hour ${Math.round(at(out, yr))}`, `Real hourly compensation, all employees ${Math.round(at(comp, yr))}`,
      `Real hourly earnings, production and nonsupervisory ${Math.round(at(pns, yr))}`, { href: bls('PRS85006093'), text: 'Open at BLS' }),
  });
};

const renderWages = () => {
  const ahe = series(snapshot, 'CEU0500000008');
  const rows = [...ahe].filter(([y]) => CPI.has(y)).sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, nominal: v, real: real(v, year) }));
  const top = peak(rows, 'real');
  $('#wages-dek').textContent = `In the dollars of each year, average hourly earnings were ${cents(rows[0].nominal)} in ${rows[0].year} and ${cents(rows.at(-1).nominal)} in ${rows.at(-1).year}.`;
  columns({
    mount: $('#real-wage-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.real,
    overlay: (r) => r.nominal,
    highlight: (r) => r === top,
    yFormat: (v) => `$${v}`,
    annotations: [{ key: top.year, text: `${top.year}: ${cents(top.real)}` }],
    aria: 'Real and nominal average hourly earnings',
    describe: (r) => tipLines(cents(r.real), `${r.year}, in ${CPI_YEAR} dollars`, `${cents(r.nominal)} at the time`, { href: bls('CEU0500000008'), text: 'Open at BLS' }),
  });
  $('#real-wage-caption').textContent = `Average hourly earnings, private-sector production and nonsupervisory employees, in ${CPI_YEAR} dollars (bars) and in the dollars of each year (red). Deflated with the CPI-W annual average, the price index for urban wage earners and clerical workers. Sources: BLS CEU0500000008, CWUR0000SA0.`;
  const mins = realMinimum(snapshot);
  const at = (yr) => mins.find((m) => m.year === yr);
  lines({
    mount: $('#minimum-chart'),
    scale: 'linear',
    yFormat: (v) => `$${v}`,
    labelW: 110,
    series: [{ label: `${CPI_YEAR} dollars`, rows: mins.map((m) => ({ x: m.year, y: m.real })), alt: true }, { label: 'At the time', rows: mins.map((m) => ({ x: m.year, y: m.nominal })) }],
    aria: 'Federal minimum wage, nominal and real',
    describe: (yr) => tipLines(cents(at(yr).real), `${yr}, in ${CPI_YEAR} dollars`, `${cents(at(yr).nominal)} at the time`, { href: SOURCES.minWage, text: 'Rate history' }),
  });
  $('#minimum-caption').textContent = `Federal minimum wage for covered nonfarm workers, averaged over the days each rate was in effect, at the time and in ${CPI_YEAR} dollars. Sources: Wage and Hour Division rate history; BLS CPI-W.`;
};

const GROUPS = [
  ['LEU0252881800', 'Men'], ['LEU0252882700', 'Women'], ['LEU0252883600', 'White'], ['LEU0252884500', 'Black'], ['LEU0252885400', 'Hispanic or Latino'],
];

const renderSpread = () => {
  const deflated = (id) => pts(series(snapshot, id)).filter((p) => CPI.has(p.x)).map((p) => ({ x: p.x, y: real(p.y, p.x), n: p.y }));
  const p10 = deflated('LEU0252911200');
  const p50 = deflated('LEU0252881500').filter((p) => p.x >= p10[0].x);
  const p90 = deflated('LEU0252911500');
  const at = (list, yr) => list.find((p) => p.x === yr);
  $('#spread-dek').textContent = `In ${CPI_YEAR} dollars, full-time wage and salary workers at the 10th percentile earned ${dollars(p10[0].y)} a week in ${p10[0].x} and ${dollars(p10.at(-1).y)} in ${p10.at(-1).x}. At the 90th percentile they earned ${dollars(p90[0].y)} and ${dollars(p90.at(-1).y)}.`;
  lines({
    mount: $('#deciles-chart'),
    scale: 'linear',
    yFormat: (v) => `$${compact(v)}`,
    labelW: 100,
    series: [{ label: '90th pct', rows: p90, alt: true }, { label: 'Median', rows: p50 }, { label: '10th pct', rows: p10, cls: 'mid' }],
    aria: 'Weekly earnings at the 10th, 50th and 90th percentiles',
    describe: (yr) => tipLines(String(yr), `weekly, ${CPI_YEAR} dollars`, `90th percentile ${dollars(at(p90, yr).y)}`, `Median ${dollars(at(p50, yr).y)}`, `10th percentile ${dollars(at(p10, yr).y)}`,
      `90th ÷ 10th: ${(at(p90, yr).n / at(p10, yr).n).toFixed(2)}`),
  });
  $('#deciles-caption').textContent = `Usual weekly earnings at the 10th percentile, median and 90th percentile, full-time wage and salary workers, annual averages, in ${CPI_YEAR} dollars. Sources: BLS LEU0252911200, LEU0252881500, LEU0252911500.`;
  fill('#groups-multiples', ...GROUPS.map(([id, label]) => {
    const m = series(snapshot, id);
    const years = [...m.keys()].sort((a, b) => a - b);
    const values = years.map((y) => m.get(y));
    return h('div', { class: 'panel', 'data-search': `${label} weekly earnings` },
      h('h4', {}, ext(bls(id), label)),
      h('p', {}, `${dollars(values[0])} a week in ${years[0]} and ${dollars(values.at(-1))} in ${years.at(-1)}`),
      miniArea({ years, values, describe: (yr, v) => tipLines(dollars(v), `${label}, ${yr}`) }));
  }));
};

const renderBasket = () => {
  const ahe = series(snapshot, 'CEU0500000008');
  const rows = PRICES.map((p) => {
    const m = series(snapshot, p.id);
    const scale = p.unit === '100 kWh' ? 100 : 1;
    const years = [...m.keys()].filter((y) => ahe.has(y)).sort((a, b) => a - b);
    const [y0, y1] = [years[0], years.at(-1)];
    return {
      key: p.id, label: `${p.item}, ${p.unit}`, a: minutes(m.get(y0) * scale, ahe.get(y0)), b: minutes(m.get(y1) * scale, ahe.get(y1)), y0, y1, p0: m.get(y0) * scale, p1: m.get(y1) * scale,
    };
  });
  const latest = rows[0].y1;
  $('#basket-dek').textContent = `The minutes are the average retail price divided by the average hourly earnings of production and nonsupervisory workers. Of the ${rows.length} items, ${rows.filter((r) => r.b < r.a).length} took fewer minutes in ${latest} than in their first year.`;
  dumbbell({
    mount: $('#basket-chart'),
    rows: sortRows(rows, 'b', 'desc'),
    years: ['First year', latest],
    format: (v) => `${v.toFixed(1)} min`,
    tickFormat: (t) => `${t} min`,
    aria: 'Minutes of work to buy common goods',
    describe: (r) => tipLines(`${r.b.toFixed(1)} minutes`, `${r.label}, ${r.y1}`, `${cents(r.p1)} at ${cents(ahe.get(r.y1))} an hour`, `${r.y0}: ${r.a.toFixed(1)} minutes, ${cents(r.p0)} at ${cents(ahe.get(r.y0))} an hour`,
      { href: bls(r.key), text: 'Open at BLS' }),
  });
  $('#basket-caption').textContent = 'Minutes of work at average hourly earnings, first year of each price series (gray) and latest (red), log scale. Electricity per 100 kWh. Sources: BLS Average Price Data; CEU0500000008.';
};

const table = (sel, caption, head, rows) => {
  for (const row of rows) {
    [...row.cells].forEach((cell, i) => {
      cell.dataset.th = head[i];
      if (/^—?$/.test(cell.textContent)) cell.dataset.empty = '';
    });
  }
  fill(sel,
    h('caption', {}, caption),
    h('thead', {}, h('tr', {}, head.map((t, i) => h('th', { scope: 'col', class: rows.some((row) => row.cells[i]?.classList.contains('n')) ? 'n' : null }, t)))),
    h('tbody', {}, rows));
};

const factTable = (sel, data, format = exact, from = '') => table(sel, [`${data.title}. ${from}${data.series}. `, cite(data.src)], data.columns,
  data.rows.map((r) => h('tr', { 'data-search': `${data.title} ${r.filter((v) => typeof v === 'string' || v === r[0]).join(' ')}` },
    r.map((v, i) => h('td', { class: i && typeof v === 'number' ? 'n' : null }, i === 0 ? String(v) : v === null ? '—' : format(v, i))))));

const histTable = (sel, data, format) => factTable(sel, data, format, 'Historical Statistics ');

const renderCanal = () => {
  const rows = HIST.erie.rows;
  const laborer = rows.filter((r) => r[1] !== null).map(([x, y]) => ({ x, y }));
  const carpenter = rows.map(([x, , y]) => ({ x, y }));
  $('#canal-dek').textContent = `Carpenters on the canal were paid ${cents(carpenter[0].y)} a day in ${carpenter[0].x} and ${cents(carpenter.at(-1).y)} in ${carpenter.at(-1).x}. The daily rates and the annual earnings are from the 1975 Historical Statistics.`;
  const at = (list, yr) => list.find((p) => p.x === yr);
  lines({
    mount: $('#erie-chart'), scale: 'linear', yFormat: (v) => `$${v}`, height: 240, labelW: 92,
    series: [{ label: 'Carpenters', rows: carpenter }, { label: 'Laborers', rows: laborer, alt: true }],
    aria: 'Daily wage rates on the Erie Canal',
    describe: (yr) => tipLines(String(yr), 'daily rate', at(laborer, yr) ? `Common labor ${cents(at(laborer, yr).y)}` : null, `Carpenters ${cents(at(carpenter, yr).y)}`),
  });
  columns({
    mount: $('#earnings-chart'),
    rows: HIST.earnings.rows.map(([year, v]) => ({ year, v })),
    key: (r) => r.year,
    value: (r) => r.v,
    height: 200,
    yFormat: (v) => `$${compact(v)}`,
    aria: 'Average annual earnings in manufacturing, 1890 to 1926',
    describe: (r, prev) => tipLines(`$${exact(r.v)}`, `a year, ${r.year}`, prev ? `${prev.year}: $${exact(prev.v)}` : null),
  });
  histTable('#erie-table', HIST.erie, (v) => cents(v));
  histTable('#earnings-table', HIST.earnings, (v) => `$${exact(v)}`);
};

const renderComposition = () => {
  const rows = ACC.filter((r) => r.composition !== null).map((r) => ({ x: r.year, y: r.composition, r }));
  const hi = peak(rows, 'y');
  const lo = peak(rows, 'y', 'min');
  $('#composition-dek').textContent = `At the end of ${LAST.year - 1} they held ${usd(LAST.fixed * 1e6)} in fixed assets and ${usd(LAST.stock * 1e6)} in inventories. In ${LAST.year} they paid ${usd(LAST.v * 1e6)} in variable capital. The ratio was highest in ${hi.x}, at ${cents(hi.y)}, and lowest in ${lo.x}, at ${cents(lo.y)}.`;
  lines({
    mount: $('#composition-chart'),
    scale: 'linear',
    yFormat: (v) => `$${v}`,
    labelW: 70,
    series: [{ label: 'C ÷ v', rows, alt: true }],
    annotations: [{ x: hi.x, text: `${hi.x}: ${cents(hi.y)}` }, { x: lo.x, text: `${lo.x}: ${cents(lo.y)}` }],
    aria: 'Constant capital per dollar of variable capital',
    describe: (yr) => {
      const r = rows.find((p) => p.x === yr).r;
      return tipLines(`${cents(r.composition)} per $1 of variable capital`, String(yr), `Fixed assets ${usd(r.fixed * 1e6)}`, `Inventories ${usd(r.stock * 1e6)}`, `Variable capital ${usd(r.v * 1e6)}`,
        { href: SOURCES.beaFixed, text: 'Fixed Assets Table 6.1' });
    },
  });
};

const renderProfit = () => {
  const rows = ACC.filter((r) => r.profit !== null).map((r) => ({ x: r.year, y: r.profit * 100, r }));
  const hi = peak(rows, 'y');
  const lo = peak(rows, 'y', 'min');
  const nos = ACC.filter((r) => r.profit !== null).map((r) => ({ x: r.year, y: ((r.parts.interest + r.parts.transfers + r.parts.profitTax + r.parts.dividends + r.parts.retained) / r.C) * 100 }));
  $('#profit-dek').textContent = 'The rate is surplus value as a percent of constant capital, which is fixed assets and inventories. The lower line counts net operating surplus only. It leaves out taxes on production and the pay of supervisors, managers, officers and trade staff.';
  lines({
    mount: $('#profit-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 116,
    series: [{ label: 's ÷ C', rows, alt: true }, { label: 'Net surplus ÷ C', rows: nos, cls: 'mid' }],
    annotations: [{ x: hi.x, text: `${hi.x}: ${percent(hi.y)}` }, { x: lo.x, text: `${lo.x}: ${percent(lo.y)}` }],
    aria: 'Rate of profit, nonfinancial corporations',
    describe: (yr) => {
      const r = rows.find((p) => p.x === yr);
      return tipLines(percent(r.y), String(yr), `Surplus value ${usd(r.r.s * 1e6)}`, `Fixed assets and inventories at the end of ${yr - 1}: ${usd(r.r.C * 1e6)}`, `Net operating surplus only: ${percent(nos.find((p) => p.x === yr).y)}`);
    },
  });
};

const renderFinance = () => {
  const fin = series(snapshot, 'A587RC');
  const dom = series(snapshot, 'A445RC');
  const rows = [...fin].sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, v: (v / dom.get(year)) * 100, d: v, t: dom.get(year) }));
  const now = rows.at(-1);
  $('#finance-dek').textContent = `That was ${usd(now.d * 1e6)} of ${usd(now.t * 1e6)}.`;
  columns({
    mount: $('#finance-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.v,
    height: 210,
    yFormat: (v) => `${v}%`,
    aria: 'Financial share of domestic corporate profits',
    describe: (r) => tipLines(percent(r.v), `of domestic corporate profits, ${r.year}`, `${usd(r.d * 1e6)} financial`, `${usd(r.t * 1e6)} in all`),
  });
};

const renderExport = () => {
  const all = series(snapshot, 'A051RC');
  const dom = series(snapshot, 'A445RC');
  const rows = pts(all).filter((p) => dom.has(p.x) && p.y > 0).map((p) => ({ x: p.x, y: ((p.y - dom.get(p.x)) / p.y) * 100, abroad: p.y - dom.get(p.x), all: p.y }));
  const now = rows.at(-1);
  const [ry, rv] = lastOf(series(snapshot, 'W160RC'));
  const part = (id) => usd(series(snapshot, id).get(ry) * 1e6);
  $('#export-dek').textContent = `In ${now.x} they were ${usd(now.abroad * 1e6)} of ${usd(now.all * 1e6)}. Income received on U.S. assets abroad was ${usd(rv * 1e6)} in ${ry}. It included ${part('B3375C')} in dividends, ${part('B3475C')} in reinvested earnings and ${part('A2067C')} in interest.`;
  const hi = peak(rows, 'y');
  lines({
    mount: $('#export-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 90,
    series: [{ label: 'From abroad', rows, alt: true }],
    annotations: [{ x: hi.x, text: `${hi.x}: ${percent(hi.y)}` }],
    aria: 'Corporate profits from the rest of the world, percent of all corporate profits',
    describe: (yr) => {
      const r = rows.find((p) => p.x === yr);
      return tipLines(percent(r.y), `of corporate profits, ${yr}`, `${usd(r.abroad * 1e6)} from the rest of the world`, `${usd(r.all * 1e6)} in all`);
    },
  });
};

const renderAffiliates = () => {
  const rows = ABROAD.affiliates.rows.map(([year, workers, part]) => ({ year, workers, part }));
  columns({
    mount: $('#affiliates-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.workers,
    height: 180,
    yFormat: (v) => (v ? `${v}M` : '0'),
    aria: 'Employment by majority-owned foreign affiliates of U.S. multinationals, millions',
    describe: (r) => tipLines(`${hrs(r.workers)} million`, `workers in foreign affiliates, ${r.year}`, `${percent(r.part)} of worldwide employment`),
  });
};

const renderClaims = () => {
  const list = [
    { label: 'Foreign claims', ids: CLAIMS[1], alt: true },
    { label: 'U.S. claims abroad', ids: CLAIMS[0], cls: 'mid' },
    { label: 'Direct investment', ids: CLAIMS[2], color: CAT[2] },
  ].map((s) => ({ ...s, rows: percentOf(snapshot, s.ids, 'A191RC').map(([x, y]) => ({ x, y })) }));
  const year = list[0].rows.at(-1).x;
  const level = (ids) => ids.reduce((n, id) => n + series(snapshot, id).get(year), 0) * 1e6;
  const [ours, theirs, direct] = CLAIMS.map(level);
  $('#claims-dek').textContent = `At the end of ${year}, U.S. claims on the rest of the world were ${usd(ours)}, and ${usd(direct)} of that was direct investment. Foreign claims on the U.S. were ${usd(theirs)}, or ${usd(Math.abs(theirs - ours))} ${theirs < ours ? 'less' : 'more'}.`;
  const at = (s, yr) => s.rows.find((p) => p.x === yr);
  lines({
    mount: $('#claims-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 150,
    height: 300,
    series: list,
    aria: 'Claims between the United States and the rest of the world, percent of GDP',
    describe: (yr) => tipLines(String(yr), 'percent of GDP, end of year', ...list.map((s) => `${s.label} ${percent(at(s, yr).y)}`)),
  });
};

const ECON = [['USA', 'United States', 'the United States'], ['CHN', 'China', 'China'], ['EUU', 'European Union', 'the European Union'], ['JPN', 'Japan', 'Japan'], ['IND', 'India', 'India']];

const renderWorld = () => {
  const gdp = worldShares(snapshot, 'NY.GDP.MKTP.CD');
  const list = ECON.map(([c, label], i) => ({ label, rows: gdp[c].map(([x, y]) => ({ x, y })), color: i ? CAT[i] : null, alt: i === 0 }));
  const year = list[0].rows.at(-1).x;
  $('#world-dek').textContent = `In ${year} the shares of ${joined(ECON.slice(2).map((e) => e[2]))} were ${joined(list.slice(2).map((s) => percent(s.rows.at(-1).y)))}.`;
  lines({
    mount: $('#world-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 116,
    height: 320,
    series: list,
    aria: 'Shares of world GDP',
    describe: (yr) => tipLines(String(yr), 'share of world GDP', ...list.map((s) => [s.label, s.rows.find((p) => p.x === yr)]).filter(([, p]) => p).map(([l, p]) => `${l} ${percent(p.y)}`)),
  });
  const man = worldShares(snapshot, 'NV.IND.MANF.CD');
  const has = (c, y) => man[c].some(([x]) => x === y);
  const years = man.USA.map(([y]) => y).filter((y) => ECON.every(([c]) => has(c, y)));
  const [y0, y1] = [years[0], years.at(-1)];
  const at = (c, y) => man[c].find(([x]) => x === y)[1];
  dumbbell({
    mount: $('#manuf-chart'),
    rows: sortRows(ECON.map(([c, label]) => ({ key: c, label, a: at(c, y0), b: at(c, y1) })), 'b', 'desc'),
    years: [y0, y1],
    format: percent,
    tickFormat: (t) => `${t}%`,
    aria: 'Shares of world manufacturing value added',
    describe: (r) => tipLines(percent(r.b), `${r.label}, ${y1}`, `${percent(r.a)} in ${y0}`),
  });
  $('#manuf-caption').textContent = `Share of world manufacturing value added, current U.S. dollars, ${y0} and ${y1}, the first and last years with figures for all five, log scale. Source: World Bank, NV.IND.MANF.CD.`;
};

const renderRentier = () => {
  const prop = percentOf(snapshot, ['A064RC', 'B703RC', 'A048RC'], 'A065RC').map(([x, y]) => ({ x, y }));
  const pay = percentOf(snapshot, ['A034RC'], 'A065RC').map(([x, y]) => ({ x, y }));
  const [year, total] = lastOf(series(snapshot, 'A065RC'));
  const v = (id) => usd(series(snapshot, id).get(year) * 1e6);
  $('#rentier-dek').textContent = `Personal income in ${year} was ${usd(total * 1e6)}. It included ${v('A064RC')} in interest, ${v('B703RC')} in dividends, ${v('A048RC')} in rent and ${v('A034RC')} in wages and salaries.`;
  const at = (list, yr) => list.find((p) => p.x === yr);
  lines({
    mount: $('#rentier-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 150,
    series: [{ label: 'Wages and salaries', rows: pay, cls: 'mid' }, { label: 'Interest, dividends, rent', rows: prop, alt: true }],
    aria: 'Property income and wages, percent of personal income',
    describe: (yr) => tipLines(String(yr), 'percent of personal income', `Interest, dividends and rent ${percent(at(prop, yr).y)}`, `Wages and salaries ${percent(at(pay, yr).y)}`),
  });
};

const renderPopulation = () => {
  const rows = POP.census.rows.map(([year, total, black, enslaved]) => ({
    year, total: total / 1e6, enslaved: enslaved === null ? null : enslaved / 1e6, raw: { total, black, enslaved },
  }));
  columns({
    mount: $('#census-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.total,
    overlay: (r) => r.enslaved,
    yFormat: (t) => (t ? `${t}M` : '0'),
    aria: 'Population at each census, millions',
    describe: (r) => tipLines(exact(r.raw.total), `counted in ${r.year}`,
      ...(r.raw.black === null ? [] : [`${exact(r.raw.black)} Black`]), ...(r.raw.enslaved === null ? [] : [`${exact(r.raw.enslaved)} enslaved`])),
  });
  const { year, ages, total } = snapshot.ages;
  const sum = (a, b) => ages.filter(([x]) => x >= a && x <= b).reduce((n, [, v]) => n + v, 0);
  const slave = POP.census.rows.filter((r) => r[3] !== null).at(-1);
  $('#population-dek').textContent = `In ${slave[0]}, ${exact(slave[3])} people were enslaved, or ${pct(slave[3] / slave[1])} of the population. The Census estimate for ${year} is ${exact(total)} residents. Of these, ${exact(sum(16, 64))} (${pct(sum(16, 64) / total)}) were aged 16 to 64, ${pct(sum(0, 15) / total)} were under 16 and ${pct(sum(65, 120) / total)} were 65 or older.`;
  columns({
    mount: $('#age-chart'),
    rows: ages.map(([age, n]) => ({ age, n: n / 1e6 })),
    key: (r) => r.age,
    attr: 'age',
    value: (r) => r.n,
    height: 200,
    yFormat: (t) => (t ? `${t}M` : '0'),
    highlight: (r) => r.age >= 16 && r.age <= 64,
    aria: 'Population by single year of age, millions',
    describe: (r) => tipLines(exact(r.n * 1e6), `age ${r.age === 100 ? '100 and older' : r.age}, ${year}`),
  });
  $('#age-caption').textContent = `Resident population by single year of age on 1 July ${year}, millions, with ages 16 to 64 in red. The last bar is 100 and older. Source: Census population estimates.`;
};

const renderNativity = () => {
  const census = POP.nativity.rows.map(([x, t, f]) => ({ x, y: (f / t) * 100, n: f }));
  const fb = series(snapshot, 'LNU01073395');
  const nb = series(snapshot, 'LNU01073413');
  const lf = pts(fb).filter((p) => nb.has(p.x)).map((p) => ({ x: p.x, y: (p.y / (p.y + nb.get(p.x))) * 100, n: p.y * 1000 }));
  $('#nativity-dek').textContent = `In ${lf.at(-1).x}, ${exact(lf.at(-1).n)} people in the civilian labor force were born abroad. The ${census.at(-1).x} census counted ${exact(census.at(-1).n)} foreign-born residents.`;
  const at = (list, yr) => list.find((p) => p.x === yr);
  lines({
    mount: $('#nativity-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 100,
    series: [{ label: 'Population', rows: census, alt: true }, { label: 'Labor force', rows: lf }],
    aria: 'Foreign born, percent of the population and of the labor force',
    describe: (yr) => {
      const c = at(census, yr);
      const l = at(lf, yr);
      return tipLines(String(yr), ...(c ? [`${percent(c.y)} of the population`, `${exact(c.n)} foreign born`] : []), ...(l ? [`${percent(l.y)} of the civilian labor force`, `${exact(l.n)} foreign born`] : []));
    },
  });
};

const POVERTY = [
  ['All Races', 'All people', null], ['Black', '', 1], ['Black Alone', 'Black', 1],
  ['White, Not Hispanic', '', 3], ['White Alone, Not Hispanic', 'White, not Hispanic', 3], ['Hispanic (any race)', 'Hispanic', 2],
];

const renderPoverty = () => {
  const list = POVERTY.filter(([k]) => snapshot.poverty[k]).map(([k, label, c]) => ({
    key: k, label, rows: snapshot.poverty[k].map(([x, y]) => ({ x, y })), alt: c === null, color: c === null ? null : CAT[c], cls: label ? null : 'faint',
  }));
  const all = list.find((s) => s.key === 'All Races').rows.at(-1);
  $('#poverty-dek').textContent = `The rate for all people was ${percent(all.y)} in ${all.x}.`;
  const name = (s) => s.label || POVERTY.find(([k]) => k === s.key)[0];
  lines({
    mount: $('#poverty-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 130,
    height: 320,
    series: list,
    aria: 'Poverty rates by race and Hispanic origin',
    describe: (yr) => tipLines(String(yr), 'percent below the poverty line', ...list.map((s) => [name(s), s.rows.find((p) => p.x === yr)]).filter(([, p]) => p).map(([l, p]) => `${l} ${percent(p.y)}`)),
  });
  const { columns: cols, years } = snapshot.homes;
  const labels = ['All households', 'White, not Hispanic', 'Black', 'Hispanic'];
  const homes = cols.map((_, k) => ({ label: labels[k], rows: years.map((r) => ({ x: r[0], y: r[k + 1] })), alt: k === 0, color: k ? CAT[[0, 3, 1, 2][k]] : null }));
  lines({
    mount: $('#homes-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 130,
    series: homes,
    aria: 'Homeownership rates by race and ethnicity',
    describe: (yr) => tipLines(String(yr), 'percent of households owning their home', ...homes.map((s) => `${s.label} ${percent(s.rows.find((p) => p.x === yr).y)}`)),
  });
};

const REGIONS = ['Northeast', 'Midwest', 'South', 'West'];

const renderRegions = () => {
  const rows = POP.regions.rows;
  const list = REGIONS.map((label, k) => ({ label, rows: rows.map((r) => ({ x: r[0], y: (r[k + 1] / r[5]) * 100, n: r[k + 1] })), alt: label === 'South', color: label === 'South' ? null : CAT[k + 1] }));
  const last = rows.at(-1);
  $('#regions-dek').textContent = `The ${last[0]} census counted ${joined(REGIONS.map((label, k) => `${exact(last[k + 1])} people in the ${label}`))}.`;
  lines({
    mount: $('#regions-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 100,
    series: list,
    aria: 'Shares of the population by region',
    describe: (yr) => tipLines(String(yr), 'share of the population', ...list.map((s) => {
      const p = s.rows.find((q) => q.x === yr);
      return `${s.label} ${percent(p.y)}, ${exact(p.n)}`;
    })),
  });
  columns({
    mount: $('#hh-chart'),
    rows: POP.households.rows.map(([year, n]) => ({ year, n })),
    key: (r) => r.year,
    value: (r) => r.n,
    height: 170,
    yFormat: (t) => String(t),
    aria: 'Average number of people per household',
    describe: (r) => tipLines(String(r.n), `people per household, ${r.year}`),
  });
};

const FUNCTIONS = [['G16008', 'Public order and safety'], ['G16007', 'National defense'], ['G16034', 'Income security'], ['G16027', 'Health'], ['G16029', 'Education']];

const renderForce = () => {
  const list = FUNCTIONS.map(([id, label], i) => ({ label, rows: percentOf(snapshot, [id], 'A191RC').map(([x, y]) => ({ x, y })), alt: i === 0, color: i ? CAT[i] : null }));
  const [year] = lastOf(series(snapshot, 'G16008'));
  const v = (id) => usd(series(snapshot, id).get(year) * 1e6);
  $('#force-dek').textContent = `In ${year}, governments spent ${v('G16009')} on police, ${v('G16011')} on law courts and ${v('G16012')} on prisons. They spent ${v('G16007')} on national defense and ${v('G16034')} on income security.`;
  const at = (s, yr) => s.rows.find((p) => p.x === yr);
  lines({
    mount: $('#force-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 150,
    height: 320,
    series: list,
    aria: 'Government expenditures by function, percent of GDP',
    describe: (yr) => tipLines(String(yr), 'percent of GDP', ...list.map((s) => `${s.label} ${percent(at(s, yr).y)}`)),
  });
  const parts = [['G16009', 'Police'], ['G16011', 'Law courts'], ['G16012', 'Prisons']].map(([id, label], i) => ({
    label, rows: percentOf(snapshot, [id], 'A191RC').map(([x, y]) => ({ x, y })), alt: i === 0, color: i ? CAT[i] : null,
  }));
  lines({
    mount: $('#police-chart'),
    scale: 'linear',
    yFormat: (t) => `${t}%`,
    labelW: 90,
    height: 220,
    series: parts,
    aria: 'Police, courts and prisons, percent of GDP',
    describe: (yr) => tipLines(String(yr), 'percent of GDP', ...parts.map((s) => `${s.label} ${Number(at(s, yr).y.toFixed(2))}%`)),
  });
};

const renderPolice = () => {
  const rows = perResidents(snapshot, ORDER.police.rows);
  const officers = rows.map((r) => ({ x: r.year, y: r.rates[0] }));
  const guards = rows.map((r) => ({ x: r.year, y: r.rates[1] }));
  const now = rows.at(-1);
  $('#police-dek').textContent = `Local governments had ${exact(now.counts[0])} full-time police officers and ${exact(now.counts[1])} full-time corrections employees in ${now.year}.`;
  const at = (list, yr) => list.find((p) => p.x === yr);
  lines({
    mount: $('#officers-chart'),
    scale: 'linear',
    yFormat: (v) => String(v),
    labelW: 110,
    height: 240,
    series: [{ label: 'Police officers', rows: officers, alt: true }, { label: 'Corrections', rows: guards, cls: 'mid' }],
    aria: 'Local government police officers and corrections employees per 10,000 residents',
    describe: (yr) => {
      const r = rows.find((x) => x.year === yr);
      return tipLines(String(yr), 'per 10,000 residents', `Police officers ${hrs(at(officers, yr).y)} (${exact(r.counts[0])} in all)`, `Corrections ${hrs(at(guards, yr).y)} (${exact(r.counts[1])} in all)`);
    },
  });
  const have = new Set(rows.map((r) => r.year));
  const gaps = Array.from({ length: now.year - rows[0].year }, (_, i) => rows[0].year + i).filter((y) => !have.has(y));
  const missing = gaps.length ? ` No figures are shown for ${joined(gaps)}.` : '';
  $('#officers-caption').textContent = `Full-time employees of local governments per 10,000 residents, ${rows[0].year} to ${now.year}. Police officers are those with power of arrest.${missing} Sources: Census Annual Survey of Public Employment and Payroll, local government tables; BEA NIPA Table 2.1, line 40.`;
};

const renderPrisons = () => {
  const rows = prisonRates(snapshot, ORDER.prisonsEarly.rows);
  const top = peak(rows, 'rate');
  const split = rows.find((r) => r.year > ORDER.prisonsEarly.rows.at(-1)[0])?.year;
  $('#prisons-dek').textContent = `The number of sentenced prisoners was ${joined([...new Set([rows[0], top, rows.at(-1)])].map((r) => `${exact(r.prisoners)} in ${r.year}`))}.`;
  columns({
    mount: $('#prison-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.rate,
    highlight: (r) => r === top,
    annotations: [{ key: top.year, text: `${top.year}: ${Math.round(top.rate)}` }],
    yFormat: (t) => String(t),
    aria: 'Sentenced prisoners per 100,000 residents',
    describe: (r) => tipLines(`${Math.round(r.rate)} per 100,000`, String(r.year), `${exact(r.prisoners)} sentenced prisoners`),
  });
  $('#prison-caption').textContent = `Sentenced prisoners in state and federal institutions per 100,000 residents. The rates to ${split - 1} are those that BJS published. The rates from ${split} are prisoners under state and federal jurisdiction with sentences of more than a year, divided by the BEA midyear population. Sources: BJS, Prisoners 1925-81; BJS National Prisoner Statistics; BEA NIPA Table 2.1, line 40.`;
};

const renderRemovals = () => {
  const rows = ORDER.removals.rows.map(([year, removed, returned]) => ({ year, removed, returned }));
  const top = peak(rows, 'removed');
  const now = rows.at(-1);
  $('#removals-dek').textContent = `There were ${exact(now.returned)} returns in ${now.year}.`;
  columns({
    mount: $('#removals-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.removed,
    highlight: (r) => r === top,
    annotations: [{ key: top.year, text: `${top.year}: ${exact(top.removed)}` }],
    aria: 'Noncitizens removed by fiscal year',
    describe: (r) => tipLines(exact(r.removed), `removed, fiscal ${r.year}`, ...(r.returned === null ? [] : [`${exact(r.returned)} returned`])),
  });
};

const renderDeployments = () => {
  const rows = ORDER.deployments.rows.map(([decade, n]) => ({ decade, n }));
  const total = rows.reduce((s, r) => s + r.n, 0);
  $('#deployments-dek').textContent = `The list has ${exact(total)} entries from 1798 to April 2023, and ${exact(rows.filter((r) => r.decade >= 1990).reduce((s, r) => s + r.n, 0))} of them began in 1990 or later.`;
  columns({
    mount: $('#deploy-chart'),
    rows,
    key: (r) => r.decade,
    attr: 'decade',
    label: (r) => `${r.decade}s`,
    value: (r) => r.n,
    height: 200,
    aria: 'Uses of U.S. armed forces abroad by decade',
    describe: (r) => tipLines(String(r.n), `${r.n === 1 ? 'instance' : 'instances'} begun in the ${r.decade}s`),
  });
};

const renderDetention = () => {
  const rows = ORDER.detention.rows.map((r) => ({ year: r[0], adp: r[1], lastDay: r[2], partial: isPartial(r) }));
  const lo = peak(rows, 'adp', 'min');
  const now = rows.at(-1);
  $('#detention-dek').textContent = `The ${now.year} average is ${(now.adp / lo.adp).toFixed(1)} times that of ${lo.year}.`;
  columns({
    mount: $('#detention-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.adp,
    height: 200,
    aria: 'Average daily population in ICE detention by fiscal year',
    describe: (r) => tipLines(exact(r.adp), `held on an average day, fiscal ${r.year}`, r.partial ? `1 October to ${dayMonth(r.lastDay)}` : null),
  });
};

const renderTroops = () => {
  const t = snapshot.troops;
  const rows = t.countries.slice(0, 15).map(([name, n]) => ({ key: name, label: placeName(name), value: n }));
  dotplot({
    mount: $('#troops-chart'),
    rows,
    scale: 'linear',
    labelShare: 0.3,
    aria: `Active-duty military personnel abroad by duty location, ${t.report}`,
    describe: (r) => tipLines(exact(r.value), `${r.label}, ${t.report}`, `${pct(r.value / t.overseas)} of those overseas`),
  });
  $('#troops-caption').textContent = `Active-duty military personnel by assigned duty location on ${longDate(t.asOf)}, for the 15 places outside the United States with the most. In all, ${exact(t.overseas)} were overseas in ${t.countries.length} places and ${exact(t.home)} were in the United States. DMDC lists territories such as Guam and Puerto Rico apart from the United States. The report covers unclassified data and leaves out some personnel on temporary duty or deployed in contingency operations. Source: Defense Manpower Data Center, personnel by duty location.`;
};

const renderArms = () => {
  const { rows: years } = ABROAD.arms;
  const all = years.reduce((n, r) => n + r.at(-1), 0) * 1e6;
  const usAt = ABROAD.arms.columns.indexOf('United States');
  const top = years.reduce((a, b) => (b[usAt] > a[usAt] ? b : a));
  const span = `${years[0][0]} to ${years.at(-1)[0]}`;
  $('#arms-dek').textContent = `Agreements of all suppliers with all recipients were ${usd(all)} from ${span}. The largest U.S. year was ${top[0]}, at ${usd(top[usAt] * 1e6)}.`;
  const rows = sortRows(armsTotals().map((s) => ({
    key: s.label, label: s.label, value: s.value * 1e6, hi: s.label === 'United States',
  })), 'value', 'desc');
  dotplot({
    mount: $('#arms-chart'),
    rows,
    scale: 'linear',
    format: usd,
    labelShare: 0.3,
    aria: `Arms transfer agreements by supplier, ${span}`,
    describe: (r) => tipLines(usd(r.value), `${r.label}, ${span}`, `${pct(r.value / all)} of the world total`),
  });
  factTable('#arms-table', ABROAD.arms, (v) => exact(v));
  const shares = ABROAD.armsShares;
  dumbbell({
    mount: $('#arms-shares-chart'),
    rows: sortRows(shares.rows.map(([label, a, b]) => ({ key: label, label, a, b })), 'b', 'desc'),
    years: shares.columns.slice(1),
    format: (v) => `${v}%`,
    tickFormat: (t) => `${t}%`,
    aria: 'Shares of world exports of major arms',
    describe: (r) => tipLines(`${r.b}%`, `${r.label}, ${shares.columns[2]}`, `${r.a}% from ${shares.columns[1]}`),
  });
  factTable('#arms-shares-table', shares, (v) => String(v));
};

const SIZE_GROUPS = [
  ['1 to 19', ['1 to 4', '5 to 9', '10 to 19']],
  ['20 to 499', ['20 to 99', '100 to 499']],
  ['500 to 9,999', ['500 to 999', '1000 to 2499', '2500 to 4999', '5000 to 9999']],
  ['10,000 or more', ['10000+']],
];

const renderConcentration = () => {
  const f = snapshot.firms;
  const rows = f.years.map((y) => ({ x: y.year, y: (y.topEmp / y.emp) * 100, d: y }));
  $('#concentration-dek').textContent = `There were ${exact(f.years[0].topFirms)} such firms in ${f.years[0].year}. All employer firms numbered ${exact(f.years.at(-1).firms)} in ${f.years.at(-1).year}.`;
  lines({
    mount: $('#bigfirm-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 90,
    height: 260,
    series: [{ label: '10,000+', rows, alt: true }],
    aria: 'Share of employment in firms with 10,000 or more employees',
    describe: (yr) => {
      const r = rows.find((p) => p.x === yr).d;
      return tipLines(percent((r.topEmp / r.emp) * 100), `of private-sector employment, ${yr}`, `${exact(r.topFirms)} firms, ${exact(r.topEmp)} employees`, `${exact(r.firms)} firms in all`, { href: SOURCES.bds, text: 'Business Dynamics Statistics' });
    },
  });
  const group = (key) => SIZE_GROUPS.map(([label, sizes]) => ({ label, value: f.sizes.filter((s) => sizes.includes(s.size)).reduce((n, s) => n + s[key], 0) })).reverse();
  waffle({ mount: $('#emp-waffle'), parts: group('emp'), aria: 'Employment by firm size' });
  waffle({ mount: $('#firm-waffle'), parts: group('firms'), aria: 'Firms by size' });
  $('#emp-caption').textContent = `Employees by size of the firm that employs them, ${f.years.at(-1).year}. Each square is 1%.`;
};

const renderUnemployment = () => {
  const old = HIST.unemployment.rows.map(([year, n, rate]) => ({ year, rate, n, partial: true }));
  const cps = [...series(snapshot, 'LNU04000000')].filter(([y]) => y > old.at(-1).year).sort((a, b) => a[0] - b[0])
    .map(([year, rate]) => ({ year, rate, n: series(snapshot, 'LNU03000000').get(year) }));
  const rows = [...old, ...cps];
  const top = peak(rows, 'rate');
  const now = snapshot.bls.LNU04000000.latest;
  $('#unemployment-dek').textContent = `In ${month(now)}, ${exact(snapshot.bls.LNU03000000.latest.value * 1000)} people were unemployed, not seasonally adjusted. The light bars, ${old[0].year} to ${old.at(-1).year}, are from Historical Statistics, and the dark bars are from BLS.`;
  columns({
    mount: $('#unemployment-chart'),
    rows,
    key: (r) => r.year,
    value: (r) => r.rate,
    highlight: (r) => r === top,
    yFormat: (v) => `${v}%`,
    annotations: [{ key: top.year, text: `${top.year}: ${percent(top.rate)}` }],
    aria: 'Unemployment rate, 1890 to now',
    describe: (r, prev) => tipLines(percent(r.rate), `${r.year}, ${r.partial ? 'Historical Statistics' : 'BLS'}`, `${exact(r.n * 1000)} unemployed`,
      prev ? `${prev.year}: ${percent(prev.rate)}` : null),
  });
  histTable('#unemployment-table', HIST.unemployment, (v, i) => (i === 2 ? percent(v) : exact(v)));
};

const U = [['LNU03025670', 'U-1'], ['LNU04023621', 'U-2'], ['LNU04000000', 'U-3'], ['LNU03327707', 'U-4'], ['LNU03327708', 'U-5'], ['LNU03327709', 'U-6']];

const renderLayers = () => {
  const rows = reserveLayers(snapshot);
  const r = rows.at(-1);
  $('#layers-dek').textContent = `That was ${exact(r.unemployed * 1000)} unemployed people, ${exact(r.partTime * 1000)} people in part-time work who wanted full-time work, and ${exact((r.marginal + r.discouraged) * 1000)} people who were not looking for work but wanted a job and were available. Of the last group, ${exact(r.discouraged * 1000)} were discouraged.`;
  stackedArea({
    mount: $('#layers-chart'),
    years: rows.map((x) => x.year),
    series: [
      { key: 'unemployed', label: 'Unemployed', color: CAT[0], values: rows.map((x) => x.unemployed * 1000) },
      { key: 'partTime', label: 'Part time, economic reasons', color: CAT[1], values: rows.map((x) => x.partTime * 1000) },
      { key: 'marginal', label: 'Other marginally attached', color: CAT[2], values: rows.map((x) => x.marginal * 1000) },
      { key: 'discouraged', label: 'Discouraged', color: CAT[3], values: rows.map((x) => x.discouraged * 1000) },
    ],
    aria: 'People unemployed, part time for economic reasons and marginally attached',
  });
  const from = rows[0].year;
  const us = U.map(([id, label], i) => ({ label, rows: pts(series(snapshot, id)).filter((p) => p.x >= from), alt: i === 5, cls: i === 2 ? 'mid' : null }));
  lines({
    mount: $('#u-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 60,
    series: us,
    aria: 'Measures of labor underutilization U-1 to U-6',
    describe: (yr) => tipLines(String(yr), 'percent', ...us.map((s) => [s.label, s.rows.find((p) => p.x === yr)]).filter(([, p]) => p).map(([label, p]) => `${label} ${percent(p.y)}`)),
  });
  const long = series(snapshot, 'LNU03008636');
  const all = series(snapshot, 'LNU03000000');
  const weeks = series(snapshot, 'LNU03008275');
  const share = [...long].filter(([y]) => all.has(y)).sort((a, b) => a[0] - b[0]).map(([x, v]) => ({ x, y: (v / all.get(x)) * 100 }));
  lines({
    mount: $('#duration-chart'), scale: 'linear', yFormat: (v) => `${v}%`, height: 240, labelW: 76,
    series: [{ label: '27 wks+', rows: share, alt: true }],
    aria: 'Share of the unemployed out of work 27 weeks or more',
    describe: (yr) => tipLines(percent(share.find((p) => p.x === yr).y), `out of work 27 weeks or more, ${yr}`, `${exact(long.get(yr) * 1000)} people`, `Average ${hrs(weeks.get(yr))} weeks`),
  });
  const open = series(snapshot, 'JTU000000000000000JOL');
  const per = [...open].filter(([y]) => all.has(y)).sort((a, b) => a[0] - b[0]).map(([x, v]) => ({ x, y: all.get(x) / v }));
  lines({
    mount: $('#openings-chart'), scale: 'linear', yFormat: (v) => String(v), height: 240, labelW: 76,
    series: [{ label: 'Per opening', rows: per }],
    aria: 'Unemployed people per job opening',
    describe: (yr) => tipLines((per.find((p) => p.x === yr).y).toFixed(2), `unemployed per opening, ${yr}`, `${exact(all.get(yr) * 1000)} unemployed`, `${exact(open.get(yr) * 1000)} openings`),
  });
  const race = [['LNU04000006', 'Black'], ['LNU04000009', 'Hispanic'], ['LNU04000003', 'White']];
  const start = Math.max(...race.map(([id]) => firstOf(series(snapshot, id))[0]));
  const rs = race.map(([id, label], i) => ({ label, rows: pts(series(snapshot, id)).filter((p) => p.x >= start && race.every(([other]) => series(snapshot, other).has(p.x))), alt: i === 0, cls: i === 2 ? 'mid' : null }));
  lines({
    mount: $('#race-chart'), scale: 'linear', yFormat: (v) => `${v}%`, labelW: 80,
    series: rs,
    aria: 'Unemployment rate by race and ethnicity',
    describe: (yr) => {
      const v = (k) => rs[k].rows.find((p) => p.x === yr)?.y;
      return tipLines(String(yr), 'unemployment rate', `Black ${percent(v(0))}`, `Hispanic or Latino ${percent(v(1))}`, `White ${percent(v(2))}`, `Black ÷ White: ${(v(0) / v(2)).toFixed(2)}`);
    },
  });
};

const renderClass = () => {
  const rows = classShares(snapshot);
  $('#class-dek').textContent = `The self-employed were ${pct(rows[0].self)} of the employed in ${rows[0].year} and ${pct(rows.at(-1).self)} in ${rows.at(-1).year}. Unpaid family workers were ${pct(rows[0].unpaid)} and ${pct(rows.at(-1).unpaid)}.`;
  stackedArea({
    mount: $('#class-chart'),
    years: rows.map((r) => r.year),
    series: [
      { key: 'wage', label: 'Wage and salary', color: 'var(--data)', values: rows.map((r) => r.wage * 100) },
      { key: 'self', label: 'Self-employed', color: CAT[0], values: rows.map((r) => r.self * 100) },
      { key: 'unpaid', label: 'Unpaid family', color: CAT[2], values: rows.map((r) => r.unpaid * 100) },
    ],
    format: percent,
    max: 100,
    aria: 'The employed by class of worker, percent',
  });
  const lf = HIST.laborForce.rows;
  columns({
    mount: $('#enslaved-chart'),
    rows: lf.filter((r) => r[3] !== null).map(([year, total, free, enslaved]) => ({ year, total, free, enslaved })),
    key: (r) => r.year,
    value: (r) => r.total * 1000,
    overlay: (r) => r.enslaved * 1000,
    height: 200,
    aria: 'Labor force, free and enslaved, 1800 to 1860',
    describe: (r) => tipLines(`${exact(r.total * 1000)} workers`, String(r.year), `${exact(r.enslaved * 1000)} enslaved, ${pct(r.enslaved / r.total)}`, `${exact(r.free * 1000)} free`),
  });
  const ag = lf.map(([x, , , , y]) => ({ x, y }));
  const mf = lf.filter((r) => r[5] !== null).map(([x, , , , , y]) => ({ x, y }));
  lines({
    mount: $('#sector-chart'), scale: 'linear', yFormat: (v) => compact(v * 1000), height: 220, labelW: 104,
    series: [{ label: 'Agriculture', rows: ag }, { label: 'Manufacturing', rows: mf, alt: true }],
    aria: 'Employment in agriculture and manufacturing, 1800 to 1960',
    describe: (yr) => tipLines(String(yr), 'employed', `Agriculture ${exact(ag.find((p) => p.x === yr).y * 1000)}`, mf.find((p) => p.x === yr) ? `Manufacturing ${exact(mf.find((p) => p.x === yr).y * 1000)}` : null),
  });
  histTable('#laborforce-table', HIST.laborForce, (v) => exact(v * 1000));
};

const NI_LABELS = {
  comp: 'Compensation', proprietors: "Proprietors' income", rent: 'Rent', profits: 'Corporate profits', interest: 'Net interest', taxes: 'Taxes on production',
};

const renderIncome = () => {
  const rows = nationalIncome(snapshot);
  const r = rows.at(-1);
  $('#income-dek').textContent = `National income was ${usd(r.total * 1e6)} in ${r.year}. Compensation was ${usd(r.parts[0].value * 1e6)}, corporate profits ${usd(r.parts[3].value * 1e6)}, rent ${usd(r.parts[2].value * 1e6)} and net interest ${usd(r.parts[4].value * 1e6)}.`;
  const list = Object.keys(NI_LABELS).map((key, i) => ({
    label: NI_LABELS[key], rows: rows.map((x) => ({ x: x.year, y: x.parts.find((p) => p.key === key).share * 100 })), color: i ? CAT[i] : null, alt: i === 0,
  }));
  list.splice(1, 0, { label: "Production workers' pay", rows: rows.filter((x) => x.workers !== null).map((x) => ({ x: x.year, y: x.workers * 100 })), cls: 'mid' });
  lines({
    mount: $('#ni-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 140,
    height: 340,
    series: list,
    aria: 'National income by type, percent',
    describe: (yr) => tipLines(String(yr), `percent of ${usd(rows.find((x) => x.year === yr).total * 1e6)}`,
      ...list.map((s) => [s.label, s.rows.find((p) => p.x === yr)]).filter(([, p]) => p).map(([label, p]) => `${label} ${percent(p.y)}`)),
  });
};

const renderHouseholds = () => {
  const rows = snapshot.income;
  const names = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Highest fifth'];
  $('#households-dek').textContent = `In ${rows[0].year} the top fifth received ${percent(rows[0].shares[4])}. The top 5% received ${percent(rows[0].top5)} in ${rows[0].year} and ${percent(rows.at(-1).top5)} in ${rows.at(-1).year}.`;
  stackedArea({
    mount: $('#quintile-chart'),
    years: rows.map((r) => r.year),
    series: names.map((label, i) => ({ key: `q${i}`, label, color: i === 4 ? CAT[0] : ['var(--w1)', 'var(--w2)', 'var(--w3)', 'var(--w4)'][i], values: rows.map((r) => r.shares[i]) })),
    format: percent,
    max: 100,
    aria: 'Share of household income by fifth',
  });
};

const renderWealth = () => {
  const w = snapshot.wealth;
  const year = (q) => Number(q.date.slice(0, 4));
  const qs = w.quarters;
  stackedArea({
    mount: $('#wealth-chart'),
    years: qs.map(year),
    series: [...DFA_GROUPS].reverse().map((g, i) => ({ key: g.key, label: g.label, color: ['var(--w4)', 'var(--w3)', 'var(--w2)', 'var(--w1)', CAT[0]][i], values: qs.map((q) => q['Net worth'][g.key] * 100) })),
    format: percent,
    max: 100,
    aria: 'Share of household net worth by wealth group',
  });
  const q = qs.at(-1);
  $('#wealth-dek').textContent = `The top 0.1% held ${pct(q['Net worth'].TopPt1)} of net worth, and the bottom 50% held ${pct(q['Net worth'].Bottom50)}. The last point in the chart is ${quarterName(q.date)}, and the others are fourth quarters.`;
  const parts = (m) => DFA_GROUPS.map((g) => ({ label: g.label, value: q[m][g.key] }));
  waffle({ mount: $('#equity-waffle'), parts: parts('Corporate equities and mutual fund shares'), format: null, aria: 'Corporate equities and mutual fund shares by wealth group' });
  waffle({ mount: $('#business-waffle'), parts: parts('Unincorporated businesses'), format: null, aria: 'Unincorporated business equity by wealth group' });
  $('#equity-caption').textContent = `Corporate equities and mutual fund shares held by households, by wealth group, in ${quarterName(q.date)}. Each square is 1%.`;
};

const FR_LABELS = {
  personal: 'Personal income taxes', social: 'Social insurance contributions', corporate: 'Corporate income taxes', production: 'Taxes on production', other: 'Other',
};

const renderTaxes = () => {
  const rows = federalReceipts(snapshot);
  const r = rows.at(-1);
  $('#taxes-dek').textContent = `Federal current receipts were ${usd(r.total * 1e6)} in ${r.year}. They included ${usd(r.parts[0].value * 1e6)} in personal income taxes, ${usd(r.parts[1].value * 1e6)} in social insurance contributions and ${usd(r.parts[2].value * 1e6)} in corporate income taxes.`;
  stackedArea({
    mount: $('#receipts-chart'),
    years: rows.map((x) => x.year),
    series: Object.keys(FR_LABELS).map((key, i) => ({ key, label: FR_LABELS[key], color: CAT[i === 4 ? 6 : i], values: rows.map((x) => x.parts.find((p) => p.key === key).share * 100) })),
    format: percent,
    max: 100,
    aria: 'Federal receipts by source, percent',
  });
};

const renderUnions = () => {
  const old = HIST.unions.rows.filter((r) => r[2] !== null).map(([x, , y]) => ({ x, y }));
  const sets = [
    { label: 'Nonfarm, 1930–70', rows: old, cls: 'mid' },
    { label: 'All, 1983 on', rows: pts(series(snapshot, 'LUU0204899600')), alt: true },
    { label: 'Government', rows: pts(series(snapshot, 'LUU0204922700')), color: CAT[1] },
    { label: 'Private sector', rows: pts(series(snapshot, 'LUU0204906600')), color: CAT[2] },
  ];
  $('#unions-dek').textContent = `In ${sets[2].rows.at(-1).x}, ${percent(sets[2].rows.at(-1).y)} of government workers and ${percent(sets[3].rows.at(-1).y)} of private-sector workers were union members. No series is shown for 1971 to 1982.`;
  lines({
    mount: $('#union-chart'),
    scale: 'linear',
    yFormat: (v) => `${v}%`,
    labelW: 124,
    series: sets,
    aria: 'Union membership rates',
    describe: (yr) => tipLines(String(yr), 'union members, percent', ...sets.map((s) => {
      const p = s.rows.find((r) => r.x === yr);
      return p ? `${s.label} ${percent(p.y)}` : null;
    })),
  });
  columns({
    mount: $('#members-chart'),
    rows: HIST.unions.rows.map(([year, members, , s]) => ({ year, members, s })),
    key: (r) => r.year,
    value: (r) => r.members * 1000,
    height: 220,
    aria: 'Union members, 1897 to 1970',
    describe: (r) => tipLines(exact(r.members * 1000), `union members, ${r.year}`, r.year < 1930 ? 'Historical Statistics D 940' : 'Historical Statistics D 946'),
  });
};

const renderRtw = () => {
  const years = rtwYears(NOW);
  const rows = years.map((r) => ({ x: r.year, y: r.n }));
  const laws = ORDER.rightToWork.rows;
  const now = rows.at(-1);
  $('#rtw-dek').textContent = `The most recent laws in force are those of ${joined(laws.filter((r) => r[0] >= 2012 && r[2] === null).map((r) => `${r[1]} (${r[0]})`))}.`;
  const named = (yr) => [
    ...laws.filter((r) => r[0] === yr).map((r) => `Enacted: ${r[1]}`),
    ...laws.filter((r) => r[2] === yr).map((r) => `Ended: ${r[1]}`),
  ];
  lines({
    mount: $('#rtw-chart'),
    scale: 'linear',
    yFormat: (v) => String(v),
    labelW: 60,
    height: 220,
    series: [{ label: 'States', rows, alt: true }],
    aria: 'States with a right-to-work law in force',
    describe: (yr) => tipLines(String(rows.find((p) => p.x === yr).y), yr === now.x ? `states, ${yr}` : `states, end of ${yr}`, ...named(yr)),
  });
  const share = ORDER.rtwShare.rows.map(([year, states, people, all]) => ({
    year, states, people, all, v: (people / all) * 100,
  }));
  columns({
    mount: $('#rtw-share-chart'),
    rows: share,
    key: (r) => r.year,
    value: (r) => r.v,
    height: 180,
    yFormat: (v) => `${v}%`,
    aria: 'Percent of the population in right-to-work states at each census',
    describe: (r) => tipLines(percent(r.v), `of the population, ${r.year} census`, `${r.states} states`, `${exact(r.people)} of ${exact(r.all)} people`),
  });
  factTable('#rtw-table', ORDER.rightToWork, (v) => String(v));
};

const renderStrikes = () => {
  const ws = [...series(snapshot, 'WSU100')].sort((a, b) => a[0] - b[0]).map(([year, n]) => ({ year, n }));
  const workers = series(snapshot, 'WSU010');
  const idle = series(snapshot, 'WSU001');
  const top = peak(ws, 'n');
  const now = ws.at(-1);
  $('#strikes-dek').textContent = `The stoppages that began in ${now.year} involved ${exact(workers.get(now.year) * 1000)} workers and had ${exact(idle.get(now.year) * 1000)} days idle.`;
  columns({
    mount: $('#strikes-chart'),
    rows: ws,
    key: (r) => r.year,
    value: (r) => r.n,
    highlight: (r) => r === top,
    annotations: [{ key: top.year, text: `${top.year}: ${top.n}` }],
    aria: 'Major work stoppages beginning each year',
    describe: (r) => tipLines(exact(r.n), `major stoppages began, ${r.year}`, `${exact(workers.get(r.year) * 1000)} workers involved`, `${exact(idle.get(r.year) * 1000)} days idle`, { href: bls('WSU100'), text: 'Open at BLS' }),
  });
  columns({
    mount: $('#idle-chart'),
    rows: [...idle].sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, v })),
    key: (r) => r.year,
    value: (r) => r.v * 1000,
    height: 200,
    aria: 'Days idle in major work stoppages',
    describe: (r) => tipLines(exact(r.v * 1000), `days idle, ${r.year}`),
  });
  const early = HIST.stoppagesByIssue.rows.map(([year, total]) => ({ year, total }));
  const gap = Array.from({ length: 8 }, (_, i) => ({ year: 1906 + i, total: 0, gap: true }));
  const late = HIST.stoppages.rows.map(([year, total, w, d]) => ({ year, total, w, d }));
  const all = [...early.filter((r) => r.year <= 1905), ...gap, ...early.filter((r) => r.year > 1905), ...late];
  columns({
    mount: $('#old-strikes-chart'),
    rows: all,
    key: (r) => r.year,
    value: (r) => r.total,
    height: 200,
    aria: 'All work stoppages, 1881 to 1970',
    describe: (r) => tipLines(r.gap ? 'No count' : exact(r.total), `work stoppages, ${r.year}`, r.w ? `${exact(r.w * 1000)} workers involved` : null, r.d ? `${exact(r.d * 1000)} days idle` : null),
  });
  const issues = HIST.stoppagesByIssue.rows.filter((r) => r[0] <= 1905);
  stackedArea({
    mount: $('#issues-chart'),
    years: issues.map((r) => r[0]),
    series: [
      { key: 'wages', label: 'Wages and hours', color: CAT[0], values: issues.map((r) => r[2]) },
      { key: 'union', label: 'Union organization', color: CAT[1], values: issues.map((r) => r[3]) },
      { key: 'other', label: 'Other and not reported', color: 'var(--data-2)', values: issues.map((r) => r[4]) },
    ],
    aria: 'Work stoppages by major issue, 1881 to 1905',
  });
  histTable('#issues-table', HIST.stoppagesByIssue);
  histTable('#stoppages-table', HIST.stoppages);
};

const renderInjury = () => {
  const rows = COAL.map(([x, miners, deaths]) => ({ x, y: perThousand(deaths, miners), miners, deaths }));
  const top = peak(rows, 'y');
  $('#injury-dek').textContent = `In ${COAL[0][0]} there were ${exact(COAL[0][2])} deaths among ${exact(COAL[0][1])} coal miners. The rate was highest in ${top.x}, at ${top.y.toFixed(2)} deaths per 1,000 miners, and was ${rows.at(-1).y.toFixed(2)} in ${rows.at(-1).x}.`;
  lines({
    mount: $('#coal-chart'),
    scale: 'linear',
    yFormat: (v) => String(v),
    labelW: 70,
    series: [{ label: 'Per 1,000', rows, alt: true }],
    annotations: [{ x: top.x, text: `${top.x}: ${top.y.toFixed(2)}` }],
    aria: 'Coal mining deaths per 1,000 miners',
    describe: (yr) => {
      const r = rows.find((p) => p.x === yr);
      return tipLines(`${r.y.toFixed(2)} per 1,000`, String(yr), `${exact(r.deaths)} killed`, `${exact(r.miners)} miners`, { href: SOURCES.msha, text: 'MSHA table' });
    },
  });
  const fw = [...series(snapshot, 'FWU00X00000080N00')].map(([year, v]) => ({ year, v }));
  const fa = [...series(snapshot, 'FAU00X00000080N00')].map(([year, v]) => ({ year, v, partial: true }));
  columns({
    mount: $('#cfoi-chart'),
    rows: [...fw, ...fa].sort((a, b) => a.year - b.year),
    key: (r) => r.year,
    value: (r) => r.v,
    height: 200,
    aria: 'Fatal work injuries',
    describe: (r) => tipLines(exact(r.v), `fatal work injuries, ${r.year}`, r.partial ? 'Coding from 2023 on' : 'Coding 2011 to 2022'),
  });
  columns({
    mount: $('#soii-chart'),
    rows: [...series(snapshot, 'ISU00000000031100')].sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, v })),
    key: (r) => r.year,
    value: (r) => r.v,
    height: 200,
    yFormat: (v) => String(v),
    aria: 'Nonfatal injury and illness rate',
    describe: (r) => tipLines(hrs(r.v), `cases per 100 full-time workers, ${r.year}`),
  });
};

const renderLobbying = () => {
  const l = snapshot.lobbying;
  const rows = sortRows(l.orgs, 'dollars', 'desc').map((o) => ({ key: String(o.id), label: o.name, value: o.dollars, hi: o.side === 'labor', o }));
  const total = (side, k) => l.orgs.filter((o) => o.side === side).reduce((n, o) => n + o[k], 0);
  $('#lobbying-dek').textContent = `The chart has ${LOBBY.filter((o) => o.side === 'business').length} business associations and ${LOBBY.filter((o) => o.side === 'labor').length} unions. In ${l.prior} the associations reported ${usd(total('business', 'prior'))} and the unions ${usd(total('labor', 'prior'))}.`;
  dotplot({
    mount: $('#lobby-chart'),
    rows,
    format: usd,
    labelShare: 0.42,
    href: (r) => `https://lda.gov/api/v1/filings/?registrant_id=${r.key}&filing_year=${l.year}`,
    linkText: () => 'Filings',
    aria: 'Reported lobbying by organization',
    describe: (r) => tipLines(`$${exact(r.value)}`, `${r.label}, ${l.year}`, `${l.prior}: $${exact(r.o.prior)}`, r.o.side === 'labor' ? 'Union' : 'Business association'),
  });
  $('#lobby-caption').textContent = `Lobbying each organization reported for itself under the Lobbying Disclosure Act, ${l.year}, log scale. Each quarterly report counts in its latest amendment. Unions are in red. Source: lda.gov API.`;
};

let tl;

const showDetail = (type, i) => {
  if (type === 'event') {
    const e = TIMELINE[i];
    fill('#timeline-detail', h('time', {}, longDate(e.date)), e.text, ' ', cite(e.src));
  } else if (type === 'person') {
    const p = PEOPLE[i];
    fill('#timeline-detail', h('time', {}, `${p.from}–${p.to ?? 'now'}`), `${p.name}. ${p.note}.`, ' ', cite(p.src));
  } else {
    const a = AGENCIES[i];
    fill('#timeline-detail', h('time', {}, String(a.since)), `${a.name} (${a.org}). ${a.facts.join('. ')}.`, ' ', cite(a.src));
  }
};

const LIMITS = [1795, NOW + 1];
const ERAS = [[1795, 1865], [1865, 1935], [1935, 1980], [1980, NOW + 1]];

const renderTimeline = () => {
  tl = timeline({
    mount: $('#timeline-svg'),
    events: TIMELINE,
    people: PEOPLE,
    projects: AGENCIES,
    limits: LIMITS,
    onSelect: showDetail,
    onRange: (d) => { $('#timeline-range').textContent = `${Math.round(d[0])}–${Math.round(d[1])}`; },
  });
  fill('#timeline-eras', ...ERAS.map(([from, to]) => h('button', { type: 'button', 'data-from': from, onclick: () => tl.set([from, to]) }, to > NOW ? `${from} on` : `${from}–${to}`)));
  const counts = Object.fromEntries(TAGS.map((t) => [t, TIMELINE.filter((e) => e.tag === t).length]));
  fill('#timeline-tags', ...TAGS.map((t) => h('button', { type: 'button', 'data-tag': t, 'aria-pressed': 'false' }, `${t} (${counts[t]})`)));
  fill('#timeline-list', ...TIMELINE.map((e, i) => h('li', { class: 'row', 'data-i': i },
    h('time', { datetime: e.date }, longDate(e.date)),
    h('span', { class: 'org' }, e.org),
    h('span', {}, h('button', { type: 'button', class: 'rowlink' }, e.text)),
    cite(e.src))));
  $('#timeline-list').addEventListener('click', (event) => {
    const li = event.target.closest('li');
    if (!li || event.target.closest('a')) return;
    const i = Number(li.dataset.i);
    tl.focus(yearOf(TIMELINE[i].date), 'event', i);
    showDetail('event', i);
    $('#timeline-svg').scrollIntoView({ block: 'center' });
  });
};

const applyTimeline = () => {
  const keep = new Set(filterTimeline(TIMELINE, { tags: [...state.tags], query: state.query }));
  $$('#timeline-list li').forEach((li) => { li.hidden = !keep.has(TIMELINE[Number(li.dataset.i)]); });
};

const knownAs = (hit) => {
  const ex = EXAMPLES.find((e) => identify(e.id)?.id === hit.id);
  if (ex) return ex.is;
  return snapshot.bls[hit.id]?.label ?? NIPA[hit.id]?.label ?? FIXED[hit.id]?.label ?? null;
};

const decode = () => {
  const value = $('#decoder-input').value;
  if (!value.trim()) {
    fill('#decoder-out', null);
    return;
  }
  const hit = identify(value);
  if (!hit) {
    fill('#decoder-out', h('p', { class: 'none' }, `No match for "${value.trim()}".`));
    return;
  }
  const known = knownAs(hit);
  fill('#decoder-out', h('dl', {},
    h('dt', {}, 'Type'), h('dd', {}, h('span', { class: 'type' }, hit.type)),
    h('dt', {}, 'ID'), h('dd', {}, h('code', {}, hit.id)),
    h('dt', {}, 'Source'), h('dd', {}, hit.db),
    h('dt', {}, 'Format'), h('dd', {}, hit.note),
    ...hit.parts.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]),
    known && h('dt', {}, 'On this page'), known && h('dd', {}, known),
    h('dt', {}, 'Open'), h('dd', {}, ext(hit.url, hit.url))));
};

const decodeAndJump = (id) => {
  $('#decoder-input').value = id;
  decode();
  $('#decoder').scrollIntoView();
};

const renderDecoder = () => {
  fill('#examples', ...EXAMPLES.map((e) => h('button', { type: 'button', class: 'example', 'data-id': e.id, title: e.is }, e.id)));
  $('#examples').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-id]');
    if (!btn) return;
    $('#decoder-input').value = btn.dataset.id;
    decode();
  });
  $('#decoder-input').addEventListener('input', decode);
  $('#decoder-input').addEventListener('focus', (event) => event.target.select());
  decode();
};

const live = (id, fmt = (v) => exact(v)) => {
  const m = series(snapshot, id);
  const [y0] = firstOf(m);
  const [y1, v1] = lastOf(m);
  return { from: y0, latest: `${fmt(v1)} (${y1})` };
};

const seriesRows = () => {
  const fixed = (name, from, source, latest, src) => ({ name, from, source, latest, src, id: null });
  const bl = (name, id, fmt) => ({ name, ...live(id, fmt), source: 'BLS', id, src: null });
  const be = (name, id, fmt) => ({ name, ...live(id, fmt), source: 'BEA', id, src: null });
  const coal = COAL.at(-1);
  const f = snapshot.firms.years;
  const inc = snapshot.income;
  const wq = snapshot.wealth.quarters;
  return sortRows([
    fixed('Erie Canal daily wages', HIST.erie.rows[0][0], 'Historical Statistics D 718', `${cents(HIST.erie.rows.at(-1)[1])} (${HIST.erie.rows.at(-1)[0]})`, 'hsus'),
    fixed('Labor force, free and enslaved', HIST.laborForce.rows[0][0], 'Historical Statistics D 167', `${exact(HIST.laborForce.rows.at(-1)[1] * 1000)} (${HIST.laborForce.rows.at(-1)[0]})`, 'hsus'),
    fixed('Work stoppages', HIST.stoppagesByIssue.rows[0][0], 'Historical Statistics D 970, D 977', `${exact(HIST.stoppages.rows.at(-1)[1])} (${HIST.stoppages.rows.at(-1)[0]})`, 'hsus'),
    fixed('Weekly hours in manufacturing', HIST.hoursRees.rows[0][0], 'Historical Statistics D 765, D 803', `${HIST.hoursBls.rows.at(-1)[1]} (${HIST.hoursBls.rows.at(-1)[0]})`, 'hsus'),
    fixed('Unemployment', HIST.unemployment.rows[0][0], 'Historical Statistics D 86', `${HIST.unemployment.rows.at(-1)[2]}% (${HIST.unemployment.rows.at(-1)[0]})`, 'hsus'),
    fixed('Union membership', HIST.unions.rows[0][0], 'Historical Statistics D 940, D 946', `${exact(HIST.unions.rows.at(-1)[1] * 1000)} (${HIST.unions.rows.at(-1)[0]})`, 'hsus'),
    fixed('Coal mining deaths', COAL[0][0], 'MSHA', `${exact(coal[2])} (${coal[0]})`, 'msha'),
    fixed('Census counts by race', POP.census.rows[0][0], 'Census working paper 56', `${exact(POP.census.rows.at(-1)[1])} (${POP.census.rows.at(-1)[0]})`, 'censusRace'),
    fixed('Foreign-born population', POP.nativity.rows[0][0], 'Census working paper 29', `${exact(POP.nativity.rows.at(-1)[2])} (${POP.nativity.rows.at(-1)[0]})`, 'censusNativity'),
    fixed('Population by region', POP.regions.rows[0][0], 'Census population change data', `${exact(POP.regions.rows.at(-1)[5])} (${POP.regions.rows.at(-1)[0]})`, 'censusRegions'),
    fixed('Removals', ORDER.removals.rows[0][0], 'DHS Table 39', `${exact(ORDER.removals.rows.at(-1)[1])} (${ORDER.removals.rows.at(-1)[0]})`, 'dhsRemovals'),
    fixed('Uses of armed forces abroad', 1798, 'CRS R42738', `${exact(ORDER.deployments.rows.reduce((n, r) => n + r[1], 0))} entries (2023)`, 'crsDeployments'),
    fixed('Sentenced prisoners', ORDER.prisonsEarly.rows[0][0], 'BJS', `${exact(snapshot.prisons.years.at(-1)[1])} (${snapshot.prisons.years.at(-1)[0]})`, 'bjsCsat'),
    fixed('Poverty by race', snapshot.poverty['All Races'][0][0], 'Census poverty table 2', `${percent(snapshot.poverty['All Races'].at(-1)[1])} (${snapshot.poverty['All Races'].at(-1)[0]})`, 'censusPoverty'),
    fixed('Homeownership by race', snapshot.homes.years[0][0], 'Census HVS Table 16', `${percent(snapshot.homes.years.at(-1)[1])} (${snapshot.homes.years.at(-1)[0]})`, 'censusHomes'),
    fixed('World GDP shares', snapshot.world['NY.GDP.MKTP.CD'].USA[0][0], 'World Bank', `${usd(snapshot.world['NY.GDP.MKTP.CD'].WLD.at(-1)[1])} (${snapshot.world['NY.GDP.MKTP.CD'].WLD.at(-1)[0]})`, 'worldBank'),
    fixed('Right-to-work laws', ORDER.rightToWork.rows[0][0], 'CRS R42575', `${ORDER.rightToWork.rows.filter((r) => r[2] === null).length} states (${NOW})`, 'crsRtw'),
    fixed('Local police officers', ORDER.police.rows[0][0], 'Census public employment', `${exact(ORDER.police.rows.at(-1)[1])} (${ORDER.police.rows.at(-1)[0]})`, 'censusApes'),
    fixed('ICE detention, average daily population', ORDER.detention.rows[0][0], 'ICE', `${exact(ORDER.detention.rows.at(-1)[1])} (fiscal ${ORDER.detention.rows.at(-1)[0]})`, 'iceDetention'),
    fixed('Shares of world arms exports', 2016, 'SIPRI', `United States ${ABROAD.armsShares.rows[0][2]}% (${ABROAD.armsShares.columns[2]})`, 'sipriArms'),
    fixed('Arms transfer agreements by supplier', ABROAD.arms.rows[0][0], 'CRS R44716', `${usd(ABROAD.arms.rows.at(-1).at(-1) * 1e6)} (${ABROAD.arms.rows.at(-1)[0]})`, 'crsArms'),
    fixed('Employment in foreign affiliates', ABROAD.affiliates.rows[0][0], 'BEA', `${ABROAD.affiliates.rows.at(-1)[1]} million (${ABROAD.affiliates.rows.at(-1)[0]})`, 'mne2023'),
    fixed('Military personnel by duty location', Number(snapshot.troops.asOf.slice(-4)), 'DMDC', `${exact(snapshot.troops.overseas)} overseas (${snapshot.troops.report})`, 'dmdcLocation'),
    { ...live('FL264194005', (v) => usd(v * 1e6)), name: 'U.S. claims on the rest of the world', source: 'Federal Reserve Z.1', src: 'z1', id: null },
    { ...live('FL264090005', (v) => usd(v * 1e6)), name: 'Foreign claims on the United States', source: 'Federal Reserve Z.1', src: 'z1', id: null },
    be('Government spending on public order and safety', 'G16008', (v) => usd(v * 1e6)),
    be('Corporate profits, all', 'A051RC', (v) => usd(v * 1e6)),
    bl('Consumer prices', 'CUUR0000SA0', (v) => v.toFixed(1)),
    bl('Consumer prices, wage earners', 'CWUR0000SA0', (v) => v.toFixed(1)),
    bl('Weekly payroll, production and nonsupervisory workers', 'CEU0500000082', (v) => usd(v * 1000)),
    { ...live('LM105020015', (v) => usd(v * 1e6)), name: 'Inventories, nonfinancial corporations', source: 'Federal Reserve Z.1', src: 'z1', id: null },
    { name: 'Fixed assets, nonfinancial corporations', ...live('k1pnofi2es00', (v) => usd(v * 1e6)), source: 'BEA', id: 'k1pnofi2es00', src: null },
    be('Compensation, nonfinancial corporations', 'A460RC', (v) => usd(v * 1e6)),
    bl('Weekly hours, manufacturing', 'CEU3000000007', hrs),
    bl('Output per hour', 'PRS85006093', (v) => v.toFixed(1)),
    bl('Major work stoppages', 'WSU100'),
    bl('Unemployment rate', 'LNU04000000', percent),
    bl('Hourly earnings, production workers', 'CEU0500000008', cents),
    fixed('Household income shares', inc[0].year, 'Census H-2', `${percent(inc.at(-1).shares[4])} to the top fifth (${inc.at(-1).year})`, 'incomeH2'),
    fixed('Firms by size', f[0].year, 'Census BDS', `${exact(f.at(-1).firms)} firms (${f.at(-1).year})`, 'bds'),
    bl('Median weekly earnings', 'LEU0252881500', dollars),
    bl('Average prices', 'APU0000708111', cents),
    bl('Union membership rate', 'LUU0204899600', percent),
    fixed('Wealth by percentile', Number(wq[0].date.slice(0, 4)), 'Federal Reserve DFA', `${pct(wq.at(-1)['Net worth'].Bottom50)} to the bottom half (${wq.at(-1).date.replace(':', ' ')})`, 'dfa'),
    bl('U-6', 'LNU03327709', percent),
    fixed('Value added by industry', snapshot.industries.years[0], 'BEA GDP by Industry', `${snapshot.industries.rows.filter((r) => r.depth === 1).length} sectors (${snapshot.industries.years.at(-1)})`, 'beaIndustry'),
    bl('Job openings', 'JTU000000000000000JOL', (v) => exact(v * 1000)),
    bl('Fatal work injuries, coding to 2022', 'FWU00X00000080N00'),
    bl('Fatal work injuries, coding from 2023', 'FAU00X00000080N00'),
    bl('Nonfatal injury rate', 'ISU00000000031100', hrs),
    fixed('Lobbying by named organizations', snapshot.lobbying.prior, 'lda.gov', `${snapshot.lobbying.orgs.length} organizations (${snapshot.lobbying.year})`, 'lda'),
  ], 'from', 'asc');
};

const renderSeries = () => {
  table('#series-table', 'Series by first year, with the latest value', ['Series', 'From', 'Source', 'Latest', 'ID'],
    seriesRows().map((r) => h('tr', { class: 'row', 'data-search': `${r.name} ${r.source} ${r.from} ${r.id ?? ''}` },
      h('td', {}, r.id ? rowLink(identify(r.id).url, r.name) : rowLink(SOURCES[r.src], r.name)),
      h('td', { class: 'n' }, r.from),
      h('td', {}, r.source),
      h('td', { class: 'n' }, r.latest),
      h('td', {}, r.id ? h('button', { type: 'button', class: 'textbtn example', 'data-id': r.id, onclick: () => decodeAndJump(r.id) }, r.id) : ''))));
};

const renderRecords = () => fill('#records',
  ...records(snapshot).map((r) => h('li', { class: 'row', 'data-search': r.text }, h('span', {}, r.text), ext(r.href, 'Source', { class: 'src rowlink' }))));

const renderReference = () => {
  table('#terms-table', 'Classical terms as computed on this page', ['Term', 'Measure', 'Source'],
    TERMS.map((t) => h('tr', { 'data-search': `${t.term} ${t.measure} ${t.table}` },
      h('td', {}, h('b', {}, t.term)), h('td', { class: 'long' }, t.measure), h('td', { class: 'long' }, t.table))));
  table('#cadence-table', 'Release schedules', ['Release', 'Schedule', ''],
    CADENCES.map((c) => h('tr', { class: 'row', 'data-search': `${c.resource} ${c.cadence}` },
      h('td', {}, h('b', {}, c.resource)), h('td', {}, c.cadence), h('td', {}, citeRow(c.src)))));
  const example = (code) => BLS_SERIES.find((x) => x.id.startsWith(code))?.id;
  table('#survey-table', 'BLS series ID prefixes', ['Prefix', 'Survey', 'Example on this page'],
    Object.entries(BLS_SURVEYS).map(([code, name]) => h('tr', { 'data-search': `${code} ${name}` },
      h('td', {}, h('code', {}, code)), h('td', {}, name),
      h('td', {}, example(code) ? h('button', { type: 'button', class: 'textbtn example', 'data-id': example(code), onclick: () => decodeAndJump(example(code)) }, example(code)) : '—'))));
};

const DATA_SOURCES = [
  ['BLS data query tool', 'https://data.bls.gov/pdq/SurveyOutputServlet'],
  ['BEA NIPA flat file', 'https://apps.bea.gov/national/Release/TXT/NipaDataA.txt'],
  ['BEA fixed assets flat file', 'https://apps.bea.gov/national/FixedAssets/Release/TXT/FixedAssets.txt'],
  ['BEA value added by industry', 'https://apps.bea.gov/industry/Release/XLS/GDPxInd/ValueAdded.xlsx'],
  ['Census Business Dynamics Statistics files', 'https://www2.census.gov/programs-surveys/bds/tables/time-series/'],
  ['Census historical income table H-2', 'https://www2.census.gov/programs-surveys/cps/tables/time-series/historical-income-households/h02ar.xlsx'],
  ['Federal Reserve DFA net worth levels', 'https://www.federalreserve.gov/releases/z1/dataviz/download/dfa-networth-levels.csv'],
  ['Lobbying Disclosure Act API', 'https://lda.gov/api/v1/filings/'],
];

const SITE = 'https://collide2954.github.io/labor-polecon/';
const REPO = 'https://github.com/collide2954/labor-polecon';

const renderSources = () => {
  const host = (url) => new URL(url).hostname.replace(/^www\./, '');
  const item = (title, url) => h('li', { class: 'row', 'data-search': `${title} ${url}` }, rowLink(url, title), ' ', h('small', {}, host(url)));
  const group = (title, items) => h('div', { class: 'srcgroup' }, h('h3', {}, title), h('ul', {}, items));
  const titled = (g) => Object.entries(SOURCES).filter(([key]) => SOURCE_TITLES[key]?.[0] === g).map(([key, url]) => item(SOURCE_TITLES[key][1], url));
  fill('#source-list',
    group('Data files and APIs', DATA_SOURCES.map(([name, url]) => item(name, url))),
    ...SOURCE_GROUPS.map((g) => [g, titled(g)]).filter(([, items]) => items.length).map(([g, items]) => group(g, items)));
  fill('#data-use',
    'The data of this page is in ', h('a', { href: 'snapshot.json', download: '' }, 'snapshot.json'),
    ', and the code is on ', ext(REPO, 'GitHub'),
    `. Cite as: Labor and capital in numbers, snapshot of ${longDate(snapshot.generated.slice(0, 10))}. ${SITE}`);
  fill('#foot',
    h('p', {}, 'Not an official government site.'),
    h('p', { class: 'made' }, 'Made by a person, with help from AI tools. Every line, chart and figure was reviewed before publishing. The numbers update on their own every Sunday.'));
};

const SEARCHABLE = [
  '#series-table tbody tr', '#records li', '#source-list li', '#terms-table tbody tr', '#cadence-table tbody tr', '#survey-table tbody tr',
  '#groups-multiples .panel', 'details.hist tbody tr',
];

const applyTables = (filtered) => {
  for (const node of $$('table.data')) node.hidden = filtered && $$('tbody tr', node).every((row) => row.hidden);
  for (const node of $$('details.hist')) {
    const found = filtered && $$('table.data', node).some((t) => !t.hidden);
    if (found && !node.open) {
      node.open = true;
      node.dataset.found = '';
    } else if (!found && 'found' in node.dataset) {
      node.open = false;
      delete node.dataset.found;
    }
  }
};

const applySections = () => {
  const filtered = state.query.trim() !== '';
  applyTables(filtered);
  const hit = (sec) => [...SEARCHABLE, '#timeline-list li'].some((sel) => $$(sel, sec).some((n) => !n.hidden));
  $$('main > section').forEach((sec) => { sec.hidden = filtered ? !hit(sec) : !inLens(sec.dataset.lens, state.lens); });
  for (const ch of $$('main > .chapter')) {
    const members = [];
    for (let n = ch.nextElementSibling; n && !n.classList.contains('chapter'); n = n.nextElementSibling) members.push(n);
    ch.hidden = members.every((n) => n.hidden);
  }
  $$('#jump a').forEach((a) => { a.hidden = $(`#${a.dataset.for}`).hidden; });
  $('#none').hidden = !filtered || $$('main > section').some((sec) => !sec.hidden);
};

const applySearch = () => {
  for (const sel of SEARCHABLE) {
    for (const node of $$(sel)) node.hidden = !matches(node.dataset.search ?? node.textContent, state.query);
  }
  applyTimeline();
  applySections();
};

const drawCharts = () => {
  tip.hide();
  state.partial = $$('main > section').some((sec) => sec.hidden);
  renderHours();
  renderDivision();
  renderSurplus();
  renderIndustries();
  renderProductivity();
  renderWages();
  renderSpread();
  renderBasket();
  renderCanal();
  renderComposition();
  renderProfit();
  renderConcentration();
  renderFinance();
  renderExport();
  renderAffiliates();
  renderClaims();
  renderWorld();
  renderRentier();
  renderUnemployment();
  renderLayers();
  renderClass();
  renderPopulation();
  renderNativity();
  renderPoverty();
  renderRegions();
  renderIncome();
  renderHouseholds();
  renderWealth();
  renderTaxes();
  renderUnions();
  renderRtw();
  renderStrikes();
  renderInjury();
  renderLobbying();
  renderForce();
  renderPolice();
  renderPrisons();
  renderRemovals();
  renderDetention();
  renderDeployments();
  renderTroops();
  renderArms();
  tl.redraw();
  applySearch();
};

let searchTimer;
const onSearch = (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = event.target.value;
    applySearch();
    if (state.partial) drawCharts();
  }, 120);
};

const applyLens = (lens, push) => {
  state.lens = lens;
  $$('#lenses button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lens === lens)));
  applySections();
  if (push) {
    history.replaceState(null, '', `${location.pathname}${lensSearch(location.search, lens)}${location.hash}`);
    drawCharts();
  }
};

const renderLenses = () => {
  fill('#lenses', ...LENSES.map((l) => h('button', { type: 'button', 'data-lens': l.id, 'aria-pressed': 'false' }, l.label)));
  fill('#jump', ...$$('main > .chapter, main > section[data-nav]').map((n) => (n.classList.contains('chapter')
    ? h('a', { href: `#${n.id}`, 'data-for': n.id, class: 'jump-ch' }, $('.chapter-title', n).textContent)
    : h('a', { href: `#${n.id}`, 'data-for': n.id }, n.dataset.nav))));
  $('#lenses').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-lens]');
    if (btn) applyLens(btn.dataset.lens, true);
  });
};

let resizeTimer;
let lastWidth = 0;
const onResize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    drawCharts();
  }, 160);
};

const init = () => {
  renderLenses();
  renderHead();
  renderLede();
  renderReference();
  renderTimeline();
  renderSeries();
  renderRecords();
  renderDecoder();
  renderSources();
  $('main').removeAttribute('aria-busy');
  drawCharts();
  applyLens(readLens(location.search), false);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  lastWidth = window.innerWidth;
  window.addEventListener('resize', onResize);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawCharts);
  $('#q').addEventListener('input', onSearch);
  $('#timeline-tags').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-tag]');
    if (!btn) return;
    const tag = btn.dataset.tag;
    if (state.tags.has(tag)) state.tags.delete(tag);
    else state.tags.add(tag);
    btn.setAttribute('aria-pressed', String(state.tags.has(tag)));
    applyTimeline();
  });
  $('#zoom-in').addEventListener('click', () => tl.zoom(0.6));
  $('#zoom-out').addEventListener('click', () => tl.zoom(1.6));
  $('#zoom-reset').addEventListener('click', () => tl.reset());
};

init();
