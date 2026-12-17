export const metrics = {
  thickness: { title: 'Film thickness', unit: 'nm', digits: 2 },
  temp: { title: 'Temperature', unit: '°C', digits: 1 },
  pressure: { title: 'Pressure', unit: 'mTorr', digits: 2 },
  resistance: { title: 'Sheet resistance', unit: 'Ω/□', digits: 1 }
};
export type Metric = keyof typeof metrics;
export const keys = Object.keys(metrics) as Metric[];
export type Limits = Record<Metric, [number, number]>;
export const defaults: Limits = {
  thickness: [97, 103], temp: [440, 460], pressure: [4.5, 5.5], resistance: [45, 55]
};

export type Wafer = Record<Metric, number> & {
  id: string; lot: string; tool: string; date: string; sites: number[];
};

// Row-major, measured from the centre. Negative y is the top of the wafer.
export const grid: [number, number][] = [];
for (let y = -6; y <= 6; y++) {
  for (let x = -6; x <= 6; x++) {
    if (x*x + y*y <= 6.5 ** 2) grid.push([x, y]);
  }
}

export function mean(values: number[]) {
  if (values.length === 0) throw Error('Empty series');
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// Sum in ten-thousandths so identical decimal readings on a limit still pass.
function siteMean(values: number[]) {
  return values.reduce((sum, n) => sum + Math.round(n * 10000), 0) / (10000 * values.length);
}

export function validate(limits: Limits) {
  for (const key of keys) {
    const [low, high] = limits[key];
    if (!Number.isFinite(low) || !Number.isFinite(high) || low >= high ||
        low < (key === 'temp' ? -273.15 : 0) || high > 1e6 || high - low < 0.000001) {
      throw Error(metrics[key].title + ': check the lower and upper limits.');
    }
  }
  return limits;
}

export function violations(row: Wafer, limits: Limits): Metric[] {
  return keys.filter(key => row[key] < limits[key][0] || row[key] > limits[key][1]);
}

export function summarize(rows: Wafer[], limits: Limits) {
  const failed = rows.filter(row => violations(row, limits).length > 0);
  return { failed, passRate: rows.length ? 100 * (rows.length - failed.length) / rows.length : null };
}

export function demo(): Wafer[] {
  let seed = 3171;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  }
  const round = (n: number) => Number(n.toFixed(2));
  return Array.from({ length: 48 }, (_, i) => {
    const angle = 0.29 * i;
    const excursion = i === 12 ? -4.5 : i === 35 ? 4.7 : i === 46 ? 3.2 : 0;
    const base = 100 + 1.15 * Math.sin(angle) + 1.9 * noise() + excursion;
    const sites = grid.map(([x, y]) => round(base + 0.22 * x - 0.12 * y
      + 1.5 * Math.cos(x/3 + angle) * Math.sin(y/3 + angle) + noise()));
    return {
      id: 'W-' + String(i+1).padStart(3, '0'),
      lot: 'LOT-' + (241 + Math.floor(i/12)), tool: 'PVD-0' + (i % 2 + 1),
      date: new Date(Date.UTC(2026, 10, 2, i * 6)).toISOString().slice(0, 16) + 'Z',
      sites, thickness: siteMean(sites),
      temp: round(450 + 12 * noise() + (i === 21 ? 18 : 0)),
      pressure: round(5 + 0.6 * noise() + (i === 35 ? 0.9 : 0)),
      resistance: round(50 - (base - 100) * 0.5 + 4 * noise() - (i === 7 ? 8 : 0))
    };
  });
}

export const header = 'wafer_id,lot,tool,timestamp_utc,temp_c,pressure_mtorr,sheet_ohm_sq,thickness_nm';
export function measurements(rows: Wafer[]) {
  return [header, ...rows.map(w => [w.id, w.lot, w.tool, w.date, w.temp, w.pressure,
    w.resistance, w.sites.join('|')].join(','))].join('\r\n');
}

export function parseCsv(text: string): Wafer[] {
  const [first, ...lines] = text.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  if (first !== header) throw Error('Unexpected header. Download the example CSV for the required columns.');
  if (!lines.length || lines.length > 2000) throw Error('Expected 1–2,000 wafer records.');
  const seen = new Set<string>();
  const result = lines.map((line, index) => {
    function fail(message: string): never { throw Error('Row ' + (index + 2) + ': ' + message); }
    function number(value: string, field: string, minimum = 0) {
      if (!/^-?\d+(\.\d{1,4})?$/.test(value) || Number(value) < minimum || Number(value) > 1e6) {
        fail('invalid ' + field + '. Use a decimal with at most four places.');
      }
      return Number(value);
    }
    const fields = line.split(',');
    if (fields.length !== 8) fail('expected eight columns.');
    const [id, lot, tool, date, temp, pressure, sheet, values] = fields;
    if (![id, lot, tool].every(v => /^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(v))) {
      fail('invalid wafer, lot or tool ID.');
    }
    if (seen.has(id)) fail('duplicate wafer ID ' + id);
    seen.add(id);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 16) + 'Z' !== date) fail('invalid UTC timestamp.');
    const points = values.split('|');
    if (points.length !== 1 && points.length !== grid.length) {
      fail('expected one thickness or ' + grid.length + ' map sites.');
    }
    const sites = points.map(v => number(v, 'thickness', 0.0001));
    return { id, lot, tool, date, sites, thickness: siteMean(sites),
      temp: number(temp, 'temperature', -273.15), pressure: number(pressure, 'pressure', 0.0001),
      resistance: number(sheet, 'sheet resistance', 0.0001) };
  });
  return result.sort((a, b) => a.date.localeCompare(b.date));
}

export function report(rows: Wafer[], limits: Limits) {
  const head = 'wafer_id,lot,tool,timestamp_utc,mean_nm,temp_c,pressure_mtorr,sheet_ohm_sq,status,violations';
  return [head, ...rows.map(row => {
    const flags = violations(row, limits);
    return [row.id, row.lot, row.tool, row.date, row.thickness.toFixed(6), row.temp, row.pressure,
      row.resistance, flags.length ? 'REVIEW' : 'PASS', flags.join('|')].join(',');
  })].join('\r\n');
}
