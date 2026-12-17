import { metrics, keys, defaults, grid, mean, demo, measurements, parseCsv, report,
  violations, summarize, validate, type Metric, type Limits, type Wafer } from './core.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const select = (id: string) => $<HTMLSelectElement>(id);
const input = (id: string) => $<HTMLInputElement>(id);
const button = (id: string) => $<HTMLButtonElement>(id);
const dialog = (id: string) => $<HTMLDialogElement>(id);
const icons: Record<string, string> = {
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  download: 'M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4',
  stack: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  tool: 'M3 4h18v13H3zM8 21h8M12 17v4M7 11h2l2-4 3 7 2-4h2',
  pass: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  temp: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v9',
  pressure: 'M3 17a10 10 0 1 1 18 0H3zM12 14l5-6M6 13h1M12 6v1'
};
function icon(name: string) {
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
}
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) el.innerHTML = icon(el.dataset.icon!);

let data = demo();
let limits = defaults;
let rows = data;
let active = data.at(-1)!;
let metric: Metric = 'thickness';
let inLog = false;
let page = 0;
const pageSize = 12;
const fmt = (n: number, key: Metric) => n.toFixed(metrics[key].digits);
const stamp = (w: Wafer) => w.date.slice(0, 16).replace('T', ' ');
const palette = ['#078f78', '#3268ea', '#8653d9', '#148baa'];

function spark(values: number[], color: string, index: number) {
  const high = Math.max(...values), low = Math.min(...values);
  const pts = values.map((n, i) => [i * 88 / Math.max(1, values.length - 1),
    high === low ? 17 : 30 - 26 * (n - low) / (high - low)].join(',')).join(' ');
  return `<svg class="spark" viewBox="-2 0 92 40" aria-hidden="true">
    <defs><linearGradient id="s${index}" x2="0" y2="1">
    <stop stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    <polygon points="0,40 ${pts} 88,40" fill="url(#s${index})"/>
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
function cards() {
  const { failed, passRate } = summarize(rows, limits);
  const items = (['thickness', 'temp', 'pressure'] as Metric[]).map(key => {
    const values = rows.map(w => w[key]);
    return [metrics[key].title, fmt(mean(values), key), metrics[key].unit, values,
      'Mean · ' + limits[key].join(' – ') + ' ' + metrics[key].unit, key === 'thickness' ? 'stack' : key] as const;
  });
  const pass = rows.map(w => violations(w, limits).length ? 0 : 1);
  const rate = pass.map((_, i) => mean(pass.slice(Math.max(0, i - 5), i+1)));
  const first = ['In specification', passRate!.toFixed(1), '%', rate,
    (rows.length - failed.length) + ' of ' + rows.length + ' wafers', 'pass'] as const;
  $('cards').innerHTML = [first, ...items].map(([name, value, unit, series, note, symbol], i) =>
    `<article class="panel" style="--accent:${palette[i]}">
    <div class="row"><i>${icon(symbol)}</i>${name}</div>
    <div class="bar"><b>${value}<small>${unit}</small></b>${series.length > 1 ? spark(series, palette[i], i) : ''}</div>
    <span>${note}</span></article>`).join('');
}

function tooltip(event: MouseEvent, label: string) {
  const tip = $('tip');
  tip.textContent = label;
  tip.hidden = false;
  tip.style.left = Math.max(4, Math.min(innerWidth - tip.offsetWidth - 8, event.clientX + 10)) + 'px';
  tip.style.top = Math.max(4, event.clientY - tip.offsetHeight - 10) + 'px';
}
function hideTip() { $('tip').hidden = true; }

function trend() {
  const info = metrics[metric];
  const [lo, hi] = limits[metric];
  const width = Math.max(285, $('chart').clientWidth);
  const values = rows.map(w => w[metric]);
  const min = Math.min(lo, ...values), max = Math.max(hi, ...values);
  const pad = (max - min) * 0.18;
  const left = width < 410 ? 50 : 63;
  const right = width - 18;
  const x = (i: number) => rows.length === 1 ? (right + left)/2 : left + i*(right-left)/(rows.length-1);
  const y = (v: number) => 12 + 218 * (max + pad - v)/(max - min + 2*pad);
  const ticks = Array.from({length: 5}, (_, i) => min + (max-min)*i/4);
  const precision = Math.min(7, Math.max(info.digits - 1, Math.ceil(-Math.log10((max-min)/4))));
  const line = values.map((n,i) => x(i) + ',' + y(n)).join(' ');
  const count = Math.min(rows.length, Math.max(2, Math.floor((right-left)/82)));
  const labels = Array.from({length: count}, (_, i) => Math.round(i*(rows.length-1)/Math.max(count-1, 1)));
  const pos = rows.indexOf(active);
  const color = (n: number) => n < lo || n > hi ? '#e25241' : '#2762e8';
  const dot = (n: number, i: number) =>
    `<circle cx="${x(i)}" cy="${y(n)}" r="${rows.length > 90 ? 2 : 3.6}" fill="${color(n)}" stroke="white" stroke-width="1"/>`;
  $('chart').innerHTML = `<svg role="img" aria-label="${info.title} by run, limits ${lo} to ${hi} ${info.unit}"
    viewBox="0 0 ${width} 267">
    <rect x="${left}" y="${y(hi)}" width="${right-left}" height="${y(lo)-y(hi)}" fill="#f1faf9"/>
    ${ticks.map(n => `<path d="M${left} ${y(n)}H${right}" stroke="#e1e8ef"/>
      <text x="${left-9}" y="${y(n)+4}" text-anchor="end">${n.toFixed(precision)}</text>`).join('')}
    ${[lo,hi].map(n => `<path d="M${left} ${y(n)}H${right}" stroke="#239884" stroke-dasharray="6 4"/>`).join('')}
    <path d="M${x(pos)} 9V232" stroke="#8594ab" stroke-dasharray="3 3"/>
    <polyline points="${line}" stroke="#3067ec" stroke-width="2.2" stroke-linejoin="round" fill="none"/>
    ${values.map(dot).join('')}
    <circle cx="${x(pos)}" cy="${y(values[pos])}" r="6" fill="${color(values[pos])}" stroke="#fff" stroke-width="2"/>
    ${labels.map(i => `<text x="${x(i)}" y="253" text-anchor="${i===rows.length-1?'end':'middle'}">${rows[i].date.slice(5,16).replace('T',' ')}</text>`).join('')}
  </svg>`;
  const nearest = (event: MouseEvent) => {
    const fraction = (event.clientX - $('chart').getBoundingClientRect().left - left)/(right-left);
    return rows[Math.round(Math.max(0, Math.min(1, fraction)) * (rows.length-1))];
  };
  $('chart').onmousemove = e => {
    const w = nearest(e);
    tooltip(e, w.id + ' · ' + fmt(w[metric], metric) + ' ' + info.unit + ' · ' + stamp(w));
  };
  $('chart').onmouseleave = hideTip;
  $('chart').onclick = e => pick(nearest(e));
  $('reading').textContent = active.id + '  ·  ' + fmt(active[metric], metric) + ' ' + info.unit
    + '  /  Spec: ' + lo + ' – ' + hi;
  button('prev').disabled = pos === 0;
  button('next').disabled = pos === rows.length-1;
}

function mapView() {
  const values = active.sites;
  const min = Math.min(...values), max = Math.max(...values);
  $('mapReading').textContent = 'Mean ' + active.thickness.toFixed(2) + ' nm  ·  Range ' + (max-min).toFixed(2) + ' nm';
  if (values.length === 1) {
    $('map').textContent = 'Single reading · No spatial data';
    $('mapReading').textContent = 'Thickness ' + active.thickness.toFixed(2) + ' nm';
    return;
  }
  const colors = ['#243792','#2453b5','#1575c4','#1395c8','#14adb9','#24c4ab','#54d395','#92de7a','#c8e866','#f5e561'];
  $('map').innerHTML = `<svg viewBox="-145 -145 290 290" role="img" aria-label="137 thickness sites for ${active.id}">
    <circle r="141" fill="#eff3fa" stroke="#d8e2ee"/>
    <clipPath id="waferClip"><circle r="136"/></clipPath>
    <g clip-path="url(#waferClip)">
    ${grid.map(([x,y],i) => {
      const ratio = min === max ? 0.5 : (values[i]-min)/(max-min);
      return `<rect data-site="${i}" x="${x*20.8-9.9}" y="${y*20.8-9.9}" width="19.8" height="19.8"
        rx="1.5" fill="${colors[Math.round(ratio*9)]}"/>`;
    }).join('')}</g><path d="M-8 140l8-8 8 8" fill="white" stroke="#d8e2ee"/></svg>
    <div class="scale">${max.toFixed(2)}<div style="background:linear-gradient(to top,${min===max ? '#24c4ab,#24c4ab' : colors.join(',')})"></div>${min.toFixed(2)}<br>nm</div>`;
  $('map').onmousemove = event => {
    const site = (event.target as SVGElement).dataset.site;
    if (site == null) return hideTip();
    tooltip(event, 'Site ' + (+site + 1) + ' · ' + values[+site] + ' nm');
  };
  $('map').onmouseleave = hideTip;
}

function pick(row: Wafer) {
  active = row;
  select('wafer').value = row.id;
  hideTip();
  trend();
  mapView();
}
function matching() {
  const query = input('search').value.toLowerCase();
  const status = select('status').value;
  return rows.filter(w => {
    const fail = violations(w, limits).length > 0;
    return inLog ? w.id.toLowerCase().includes(query) && (!status || status === (fail ? 'fail' : 'pass')) : fail;
  });
}

function table() {
  const filtered = matching().reverse();
  const start = page * pageSize;
  $('rows').replaceChildren();
  for (const w of filtered.slice(start, start + pageSize)) {
    const flags = violations(w, limits);
    const tr = document.createElement('tr');
    // IDs have a strict alphanumeric allowlist. No raw file contents are inserted.
    tr.innerHTML = `<td><button class="link">${w.id}</button></td><td>${w.lot}</td><td>${w.tool}</td>
      <td>${stamp(w)}</td>${keys.map(k => `<td class="${flags.includes(k)?'warn':''}" title="${w[k]}">${fmt(w[k], k)}</td>`).join('')}
      <td><span class="badge ${flags.length?'review':''}">${flags.length ? 'Review' : 'Pass'}</span></td>`;
    tr.onclick = () => { active = w; switchView(false); window.scrollTo(0,0); };
    $('rows').append(tr);
  }
  $('count').textContent = String(filtered.length);
  $('pager').hidden = filtered.length <= pageSize;
  $('range').textContent = (start+1) + '–' + Math.min(start+pageSize,filtered.length) + ' of ' + filtered.length;
  button('back').disabled = page === 0;
  button('forward').disabled = start+pageSize >= filtered.length;
  button('export').disabled = inLog && !filtered.length;
  if (!filtered.length) $('rows').innerHTML = '<tr><td colspan="9">' +
    (inLog ? 'No matching wafers.' : 'All wafers in this selection meet the specifications.') + '</td></tr>';
}

function options(id: string, values: string[], label?: string) {
  const list = select(id);
  list.replaceChildren();
  if (label) list.add(new Option(label, ''));
  for (const value of new Set(values)) list.add(new Option(value, value));
}

function render() {
  const tool = select('tool').value, lot = select('lot').value;
  rows = data.filter(w => (!lot || w.lot === lot) && (!tool || w.tool === tool));
  if (!rows.includes(active)) active = rows.at(-1)!;
  $('dates').textContent = rows[0].date.slice(0,10) + ' – ' + rows.at(-1)!.date.slice(0,10) + ' UTC';
  if (!inLog) {
    cards();
    options('wafer', rows.map(w => w.id));
    pick(active);
  }
  page = 0;
  table();
}

function switchView(log: boolean) {
  inLog = log;
  $('heading').textContent = log ? 'Wafer log' : 'Process overview';
  $('overview').setAttribute('aria-pressed', String(!log));
  $('log').setAttribute('aria-pressed', String(log));
  $('summary').hidden = $('view').hidden = log;
  $('logTools').hidden = !log;
  $('recordsTitle').textContent = log ? 'Measurements' : 'Review queue';
  input('search').value = select('status').value = '';
  render();
}

function toolsForLot() {
  const chosen = select('tool').value;
  const lot = select('lot').value;
  const available = data.filter(w => !lot || w.lot === lot).map(w => w.tool);
  options('tool', available, 'All tools');
  if (available.includes(chosen)) select('tool').value = chosen;
}

function replaceData(next: Wafer[], isDemo: boolean) {
  data = next;
  active = next.at(-1)!;
  options('lot', data.map(w => w.lot), 'All lots');
  select('tool').value = '';
  toolsForLot();
  $('source').textContent = isDemo ? 'Demo data' : 'Local CSV';
  switchView(false);
  dialog('upload').close();
}

function download(csv: string, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function editLimits(values: Limits) {
  $('limitsError').textContent = '';
  $('fields').innerHTML = '<b>Metric</b><b>Lower</b><b>Upper</b>' + keys.map(k => {
    const name = metrics[k].title + ' (' + metrics[k].unit + ')';
    return '<span>' + name + '</span>' + values[k].map((n,i) =>
      `<input type="number" step="any" required id="${k}${i}" value="${n}"
        aria-label="${name} ${i ? 'upper' : 'lower'}">`).join('');
  }).join('');
}
$('spec').onclick = () => { editLimits(limits); dialog('settings').showModal(); };
$('reset').onclick = () => editLimits(defaults);
$('limits').onsubmit = event => {
  event.preventDefault();
  const next = {} as Limits;
  for (const k of keys) next[k] = [input(k+'0').valueAsNumber, input(k+'1').valueAsNumber];
  try {
    limits = validate(next);
    dialog('settings').close();
    render();
  } catch (e) { $('limitsError').textContent = (e as Error).message; }
};
for (const el of document.querySelectorAll<HTMLButtonElement>('.close')) {
  el.onclick = () => el.closest('dialog')!.close();
}
$('import').onclick = () => {
  input('file').value = $('fileError').textContent = '';
  dialog('upload').showModal();
};
$('template').onclick = () => download(measurements(demo()), 'wafer-example.csv');
$('restore').onclick = () => replaceData(demo(), true);
$('load').onclick = async () => {
  try {
    const file = input('file').files?.[0];
    if (!file || file.size > 5000000) throw Error('Choose a CSV file up to 5 MB.');
    const next = parseCsv(await file.text());
    if (dialog('upload').open && file === input('file').files?.[0]) replaceData(next, false);
  } catch (e) { $('fileError').textContent = (e as Error).message; }
};
$('export').onclick = () => download(report(inLog ? matching() : rows, limits), 'wafer-report.csv');
$('view').onclick = $('log').onclick = () => switchView(true);
$('overview').onclick = () => switchView(false);
select('lot').onchange = () => { toolsForLot(); render(); };
select('tool').onchange = render;
for (const k of keys) select('metric').add(new Option(metrics[k].title + ' (' + metrics[k].unit + ')', k));
select('metric').onchange = () => { metric = select('metric').value as Metric; trend(); };
select('wafer').onchange = () => pick(rows[select('wafer').selectedIndex]);
$('prev').onclick = () => pick(rows[rows.indexOf(active)-1]);
$('next').onclick = () => pick(rows[rows.indexOf(active)+1]);
$('back').onclick = () => { page--; table(); };
$('forward').onclick = () => { page++; table(); };
$('search').oninput = $('status').onchange = () => { page = 0; table(); };
window.addEventListener('resize', () => { if (!inLog) trend(); });
replaceData(data, true);
