import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findings } from '../../src/findings.js';
import snapshot from '../../src/snapshot.js';

const yrs = (pairs) => ({ years: pairs });
const ann = (pairs, latest = null) => ({ annual: pairs, latest });
const weekly = (pairs) => ann(pairs.map(([y, v]) => [y, (v * 1000) / (365.25 / 7)]));

const fixture = {
  generated: '2026-11-04T01:37:31.893Z',
  bls: {
    CEU3000000007: ann([[1939, 37.8], [2025, 41.1]]),
    PRS85006093: ann([[1947, 20], [1964, 40], [2025, 120]]),
    PRS85006153: ann([[1947, 40], [2025, 100]]),
    CUUR0000SA0: ann([[1964, 31], [1968, 34.8], [1972, 41.8], [1980, 82.4], [2025, 321.943]]),
    CWUR0000SA0: ann([[1964, 31], [1968, 34.8], [1972, 41.8], [1980, 82.4], [2025, 321.943]]),
    CEU0500000082: weekly([[1972, 90], [2025, 800]]),
    CEU4142000082: weekly([[1972, 10], [2025, 100]]),
    CEU4200000082: weekly([[1972, 10], [2025, 100]]),
    CEU5500000082: weekly([[1972, 10], [2025, 100]]),
    CEU1021000082: weekly([[2025, 5]]),
    CEU2000000082: weekly([[2025, 8]]),
    LNU01073395: ann([[2025, 191]]),
    LNU01073413: ann([[2025, 809]]),
    LEU0252911200: ann([[2025, 619]]),
    LEU0252911500: ann([[2025, 2905]]),
    APU0000708111: ann([[1980, 0.844], [2025, 4.252]]),
    CEU0500000008: ann([[1964, 2.53], [1980, 6.85], [2025, 31.35]]),
    LNU04000000: ann([[2025, 4.3]], { year: 2026, period: 'M09', value: 4 }),
    LNU03000000: ann([[2025, 7314]]),
    LNU03008636: ann([[2025, 1696]]),
    LNU02032194: ann([[2025, 4831]]),
    LNU05026642: ann([[2025, 1716]]),
    LNU05026645: ann([[2025, 509]]),
    LNU02000000: ann([[1948, 58343], [2025, 163493]]),
    LNU02032184: ann([[1948, 1646], [2025, 1523]]),
    LNU02032187: ann([[1948, 44222], [2025, 152074]]),
    LNU02032185: ann([[1948, 4665], [2025, 680]]),
    LNU02032192: ann([[1948, 6110], [2025, 9156]]),
    LNU02032186: ann([[1948, 1317], [2025, 22]]),
    LNU02032193: ann([[1948, 384], [2025, 38]]),
    LUU0204899600: ann([[2025, 10]]),
    WSU100: ann([[1952, 470], [2025, 30]]),
    FAU00X00000080N00: ann([[2024, 5070]]),
  },
  nipa: {
    A457RC: yrs([[1972, 125], [2025, 1500]]),
    A460RC: yrs([[1972, 100], [2025, 1000]]),
    A132RC: yrs([[1972, 130], [2025, 1100]]),
    A443RC: yrs([[1972, 110], [2025, 900]]),
    B461RC: yrs([[1972, 100], [2025, 800]]),
    A4103C: yrs([[2025, 1100]]),
    N4159C: yrs([[2025, 60]]),
    N4164C: yrs([[2025, 40]]),
    N4107C: yrs([[2025, 10]]),
    N4112C: yrs([[2025, 10]]),
    A032RC: yrs([[2025, 4000]]),
    A033RC: yrs([[2025, 2432]]),
    A034RC: yrs([[2025, 2000]]),
    A051RC: yrs([[1948, 100], [2025, 624]]),
    A064RC: yrs([[2025, 400]]),
    B703RC: yrs([[2025, 300]]),
    A048RC: yrs([[2025, 164]]),
    A065RC: yrs([[2025, 4000]]),
    A191RC: yrs([[1945, 1000], [1959, 1000], [2025, 1000]]),
    G16008: yrs([[1959, 8], [2025, 18]]),
    B230RC: yrs([[1978, 222585], [1993, 260000], [2008, 304718], [2021, 332048]]),
    W005RC: yrs([[1929, 100], [2025, 1000]]),
    B075RC: yrs([[1929, 33], [2025, 78]]),
    A445RC: yrs([[1948, 96], [2025, 400]]),
    A587RC: yrs([[2025, 100]]),
  },
  fixed: { k1pnofi2es00: yrs([[1971, 300], [2024, 3500]]), m1n21001es00: yrs([[2025, 10]]), m1n23001es00: yrs([[2025, 1]]) },
  z1: { LM105020015: yrs([[1971, 75], [2024, 500]]), FL264194005: yrs([[1945, 64], [2025, 1282]]), FL264090005: yrs([[1945, 60], [2025, 1939]]) },
  troops: {
    report: 'August 2026', asOf: 'August 31, 2026', home: 1175538, overseas: 176410, countries: [['JAPAN', 56122], ['GERMANY', 37561], ['KOREA, SOUTH', 22574], ['ITALY', 12903]],
  },
  industries: {
    years: [2024, 2025],
    rows: [
      { label: 'Gross domestic product', depth: 2, comp: [0, 0], taxes: [0, 0], gos: [0, 0] },
      { label: 'Mining', depth: 1, comp: [10, 10], taxes: [5, 5], gos: [25, 25] },
      { label: 'Construction', depth: 1, comp: [10, 10], taxes: [1, 1], gos: [4, 4] },
      { label: 'Federal', depth: 1, comp: [10, 10], taxes: [0, 0], gos: [1, 1] },
    ],
  },
  world: { 'NY.GDP.MKTP.CD': { USA: [[1960, 40], [2025, 26]], CHN: [[1960, 4], [2025, 17]], WLD: [[1960, 100], [2025, 100]] } },
  poverty: { 'Black Alone': [[2025, 17.3]], 'Hispanic (any race)': [[2025, 13.9]], 'White Alone, Not Hispanic': [[2025, 7.5]], 'All Races': [[2025, 10.2]] },
  prisons: { years: [[1978, 294396], [2008, 1547742], [2021, 1163665]] },
  firms: { release: 2023, years: [{ year: 2023, firms: 100, emp: 1000, topFirms: 3, topEmp: 299 }], top: '10000+' },
  income: [{ year: 2025, shares: [3, 8.2, 13.9, 22.5, 52.4], top5: 23.5 }],
  wealth: {
    latest: '2026:Q2',
    quarters: [{ date: '2026:Q2', 'Net worth': { TopPt1: 0.15, RemainingTop1: 0.17, Bottom50: 0.023 }, 'Corporate equities and mutual fund shares': { TopPt1: 0.25, RemainingTop1: 0.26, Bottom50: 0.006 } }],
  },
  lobbying: {
    year: 2025,
    orgs: [
      { side: 'business', dollars: 70_000_000 },
      { side: 'business', dollars: 30_000_000 },
      { side: 'labor', dollars: 3_400_000 },
      { side: 'labor', dollars: 1_600_000 },
    ],
  },
};

test('findings state each section as a number', () => {
  const f = findings(fixture);
  assert.equal(f.hours, 'The average manufacturing week was 60 hours in 1890 and 41.1 hours in 2025');
  assert.equal(f.division, 'Of a 41.1-hour manufacturing week in 2025, 13.7 hours match wages and 27.4 match surplus value');
  assert.equal(f.surplus, 'Nonfinancial corporations had $2.00 of surplus value per dollar of variable capital in 2025');
  assert.equal(f.industries, 'The rate in 2025 was highest in mining, at $5.00 of surplus value per dollar of variable capital, and lowest in construction, at $0.75');
  assert.equal(f.productivity, 'Output per hour in 2025 was 3 times its 1964 level. Real hourly earnings of production and nonsupervisory workers were 1.2 times their 1964 level');
  assert.equal(f.wages, 'In 2025 dollars, production and nonsupervisory workers earned $26.27 an hour in 1964 and $31.35 in 2025');
  assert.equal(f.minimum, 'The federal minimum wage was highest in 1968, at $14.65 in 2025 dollars. It is now $7.25');
  assert.equal(f.spread, 'The 90th percentile of weekly earnings was 4.7 times the 10th in 2025');
  assert.equal(f.basket, 'A dozen eggs cost 7.4 minutes of work in 1980 and 8.1 minutes in 2025');
  assert.equal(f.canal, 'Laborers on the Erie Canal were paid $0.71 a day in 1828 and $1.25 in 1881');
  assert.equal(f.composition, 'Nonfinancial corporations had $8.00 of constant capital per dollar of variable capital in 2025');
  assert.equal(f.profit, 'The rate of profit was 25% in 2025. It was highest in 2025, at 25%, and lowest in 1972, at 20%');
  assert.equal(f.concentration, 'The 3 firms with 10,000 or more employees had 29.9% of private-sector workers in 2023');
  assert.equal(f.finance, 'Financial corporations had 25% of domestic corporate profits in 2025');
  assert.equal(f.unemployment, 'The unemployment rate was 24.9% in 1933 and 4% in September 2026');
  assert.equal(f.layers, 'In 2025, 13.9 million people were unemployed, part time for economic reasons or marginally attached to the labor force');
  assert.equal(f.duration, 'Of the unemployed in 2025, 23.2% had looked for work for 27 weeks or more');
  assert.equal(f.class, 'Wage and salary workers were 78.6% of the employed in 1948 and 93.9% in 2025');
  assert.equal(f.enslaved, 'In 1860, 2,340,000 of 11,110,000 workers were enslaved, or 21.1%');
  assert.equal(f.income, 'Compensation was 60.8% of national income in 2025. That includes 24.3% for production and nonsupervisory workers. Corporate profits were 15.6%');
  assert.equal(f.households, 'The top fifth of households received 52.4% of income in 2025, and the bottom fifth received 3%');
  assert.equal(f.wealth, 'The top 1% held 32% of net worth and 51% of corporate equities and fund shares in the second quarter of 2026');
  assert.equal(f.taxes, 'Corporate income taxes were 33% of federal receipts in 1929 and 7.8% in 2025');
  assert.equal(f.rtw, 'Right-to-work laws are in force in 26 states, and 12 of the laws were enacted by 1947. At the 2020 census, 50.3% of the population lived in states with such a law');
  assert.equal(f.unions, 'Union members were 35.5% of nonfarm employment in 1945 and 10% of wage and salary workers in 2025');
  assert.equal(f.strikes, 'The number of major work stoppages that began in the year was 470 in 1952 and 30 in 2025');
  assert.equal(f.issues, 'From 1881 to 1905, 53.8% of stoppages were over wages and hours');
  assert.equal(f.injury, 'Coal mining had 3,242 deaths in 1907 and 8 in 2025. There were 7 from January to September 2026');
  assert.equal(f.fatal, 'There were 5,070 fatal work injuries in 2024');
  assert.equal(f.export, 'Profits from the rest of the world were 4% of all corporate profits in 1948 and 35.9% in 2025');
  assert.equal(f.affiliates, "Majority-owned foreign affiliates of U.S. multinationals had 14 million workers in 2023, or 31.9% of the multinationals' worldwide employment");
  assert.equal(f.claims, 'U.S. claims on the rest of the world were 6.4% of GDP in 1945 and 128.2% in 2025. Foreign claims on the U.S. were 6% and 193.9%');
  assert.equal(f.world, "The U.S. share of world GDP was 40% in 1960 and 26% in 2025. China's share was 4% and 17%");
  assert.equal(f.rentier, 'Interest, dividends and rent were 21.6% of personal income in 2025, and wages and salaries were 50%');
  assert.equal(f.population, 'The census counted 3,929,214 people in 1790 and 331,449,281 in 2020');
  assert.equal(f.nativity, 'People born abroad were 14.8% of the population in 1890 and 19.1% of the civilian labor force in 2025');
  assert.equal(f.poverty, 'In 2025, 17.3% of Black people, 13.9% of Hispanic people and 7.5% of non-Hispanic white people were below the poverty line');
  assert.equal(f.regions, 'The South had 31.9% of the population in 1910 and 38.1% in 2020');
  assert.equal(f.force, 'Government spending on public order and safety was 0.8% of GDP in 1959 and 1.8% in 2025');
  assert.equal(f.police, 'Local governments had 18.5 police officers per 10,000 residents in 1993 and 18.9 in 2021. They had 7 corrections employees per 10,000 residents in 1993 and 7.6 in 2021');
  assert.equal(f.prisons, 'The number of sentenced prisoners per 100,000 residents was 79 in 1925, 508 in 2008 and 350 in 2021');
  assert.equal(f.removals, 'The number of noncitizens removed was 2,801 in 1892, 432,334 in 2013 and 108,733 in 2022');
  assert.equal(f.detention, 'The average daily population in ICE detention was 50,165 in fiscal 2019, 19,254 in fiscal 2021 and 64,508 in fiscal 2026 through 11 July');
  assert.equal(f.deployments, 'The CRS list of uses of U.S. armed forces abroad has 1 entry that began in the 1790s and 103 that began in the 2010s');
  assert.equal(f.stationed, 'In August 2026, 176,410 active-duty military personnel were overseas. The largest numbers were in Japan (56,122), Germany (37,561) and South Korea (22,574)');
  assert.equal(f.armsShares, "The United States had 42% of the world's exports of major arms from 2021 to 2025 and 36% from 2016 to 2020. Russia's share went from 21% to 6.8%");
  assert.equal(f.arms, 'From 2008 to 2015, the United States made $265.5B in arms transfer agreements, or 45.5% of the world total. Russia made $88.5B');
  assert.equal(f.lobbying, 'The business groups listed here reported $100M in lobbying in 2025, and the unions listed here reported $5M');
  assert.match(f.history, /^The timeline has \d+ events from 1798 to \d{4}$/);
});

test('real snapshot gives every finding as text without filler words', () => {
  const f = findings(snapshot);
  assert.ok(Object.keys(f).length >= 48);
  for (const [key, text] of Object.entries(f)) {
    assert.equal(typeof text, 'string', key);
    assert.ok(text.length > 10 && text.length < 180, `${key}: ${text}`);
    assert.doesNotMatch(text, /NaN|undefined|null|Infinity/, `${key}: ${text}`);
    assert.doesNotMatch(text, /[;—:]|\d\.\d{3}|\.$/, `${key}: ${text}`);
    assert.match(text, /^[A-Z].* (is|are|was|were|had|has|held|made|cost|received|counted|reported|earned|match)\b/, `${key}: ${text}`);
    assert.doesNotMatch(text, /\b(only|just|mere|merely|soar\w*|plung\w*|stagger\w*|shock\w*)\b/i, `${key}: ${text}`);
  }
});
