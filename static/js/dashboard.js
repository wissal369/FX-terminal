let candleInst = null, volInst = null;
let currentData = [], currentMeta = {};
let currentTf = 1;
let volType = 'bar';

/* ── Clock ── */
function updateClock() {
const now = new Date();
document.getElementById('clockDisplay').textContent =
now.toUTCString().replace('GMT','UTC').slice(5,25);
}
setInterval(updateClock, 1000); updateClock();

/* ── Default date = yesterday ── */
const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
document.getElementById('date').value = yesterday.toISOString().split('T')[0];

/* ── Helpers ── */
function dec(pair) { return ['USDJPY','EURJPY','GBPJPY'].includes(pair) ? 3 : 5; }
function fmt(n, d) { return n.toFixed(d); }

function setStatus(msg, err) {
const el = document.getElementById('status');
el.innerHTML = '<span>' + msg + '</span>';
el.className = 'statusbar' + (err ? ' err' : '');
}

function setTf(tf, btn) {
currentTf = tf;
document.querySelectorAll('.tf-pill').forEach(b => b.classList.remove('active'));
btn.classList.add('active');
}

function resetZoom() {
if (candleInst) candleInst.resetZoom();
if (volInst) volInst.resetZoom();
}

/* ── Metrics ── */
function setMetrics(rows, pair) {
const d = dec(pair);
const open = rows[0].Open, close = rows[rows.length-1].Close;
const high = Math.max(...rows.map(r => r.High));
const low  = Math.min(...rows.map(r => r.Low));
const chg  = close - open, pct = (chg / open * 100);
const vol  = rows.reduce((s,r) => s + r.Volume, 0);
const spr  = rows.reduce((s,r) => s + r.Spread, 0) / rows.length;
const bulls = rows.filter(r => r.Close >= r.Open).length;
const bears = rows.length - bulls;
const range = high - low;
const bodies = rows.map(r => Math.abs(r.Close - r.Open));
const avgBody = bodies.reduce((a,b) => a+b, 0) / rows.length;
const mult = d >= 5 ? 10000 : 100;

// Range-based volatility score (crude ATR proxy)
const atrProxy = rows.reduce((s,r) => s + (r.High - r.Low), 0) / rows.length * mult;

document.getElementById('mO').textContent = fmt(open, d);
document.getElementById('mH').textContent = fmt(high, d);
document.getElementById('mL').textContent = fmt(low, d);
document.getElementById('mC').textContent = fmt(close, d);
document.getElementById('mCsub').textContent = (chg>=0?'▲':'▼') + ' vs open';
document.getElementById('mCount').textContent = rows.length;
document.getElementById('mVol').textContent = vol.toFixed(2);
document.getElementById('mSpread').textContent = (spr * mult).toFixed(1) + ' pips';
document.getElementById('mRatio').textContent = bulls + ' / ' + bears;
document.getElementById('mVol2').textContent = atrProxy.toFixed(1) + ' pips';

const el = document.getElementById('mChg');
el.textContent = (chg>=0?'+':'') + fmt(chg,d) + ' (' + pct.toFixed(2) + '%)';
el.className = 'mv ' + (chg>=0 ? 'up' : 'dn');

// Side panel
const bullPct = (bulls / rows.length * 100).toFixed(1);
document.getElementById('sBullPct').textContent = bullPct + '%';
document.getElementById('sBullBar').style.width = bullPct + '%';
document.getElementById('sBullSub').textContent = bulls + ' of ' + rows.length + ' bullish';
document.getElementById('sRange').textContent = (range * mult).toFixed(1) + ' pips';
document.getElementById('sRangeSub').textContent = 'H ' + fmt(high,d) + ' → L ' + fmt(low,d);

const peakRow = rows.reduce((a,b) => b.Volume > a.Volume ? b : a, rows[0]);
document.getElementById('sPeakVol').textContent = peakRow.Volume.toFixed(4);
document.getElementById('sPeakTime').textContent = '@ ' + peakRow.UTC.slice(11,16) + ' UTC';
document.getElementById('sBody').textContent = (avgBody * mult).toFixed(2) + ' pips';
}

/* ── Candle chart ── */
function buildCandle(rows, pair) {
const d = dec(pair);
const cData = rows.map(r => ({ x: new Date(r.UTC).getTime(), o: r.Open, h: r.High, l: r.Low, c: r.Close }));
if (candleInst) candleInst.destroy();
candleInst = new Chart(document.getElementById('cc'), {
type: 'candlestick',
data: { datasets: [{
label: 'OHLC', data: cData,
color: { up: '#1de9a8', down: '#f04060', unchanged: '#5a7099' },
borderColor: { up: '#0db87e', down: '#c0243e', unchanged: '#2e3e5c' }
}]},
options: {
responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
plugins: {
  legend: { display: false },
  tooltip: {
    backgroundColor: '#0d1220', borderColor: 'rgba(60,90,160,0.3)', borderWidth: 1,
    titleColor: '#5a7099', bodyColor: '#dce5f5',
    titleFont: { family: 'DM Mono', size: 11 }, bodyFont: { family: 'DM Mono', size: 11 },
    padding: 10,
    callbacks: {
      title: ctx => { const t = new Date(ctx[0].raw.x); return t.toUTCString().slice(5,22) + ' UTC'; },
      label: ctx => { const v = ctx.raw; return [`O: ${fmt(v.o,d)}  H: ${fmt(v.h,d)}`, `L: ${fmt(v.l,d)}  C: ${fmt(v.c,d)}`]; }
    }
  },
  zoom: {
    zoom: { wheel: { enabled: true, speed: 0.08 }, pinch: { enabled: true }, mode: 'x' },
    pan: { enabled: true, mode: 'x' }
  }
},
scales: {
  x: {
    type: 'timeseries',
    time: { unit: 'minute', displayFormats: { minute: 'HH:mm' } },
    ticks: { maxTicksLimit: 14, color: '#2e3e5c', font: { family: 'DM Mono', size: 10 } },
    grid: { color: 'rgba(60,90,160,0.07)' },
    border: { color: 'rgba(60,90,160,0.2)' }
  },
  y: {
    position: 'right',
    ticks: { color: '#2e3e5c', font: { family: 'DM Mono', size: 10 }, callback: v => v.toFixed(d >= 5 ? 4 : 2) },
    grid: { color: 'rgba(60,90,160,0.07)' },
    border: { color: 'rgba(60,90,160,0.2)' }
  }
}
}
});
}

/* ── Volume chart ── */
function buildVol(rows, type) {
const vData = rows.map(r => ({ x: new Date(r.UTC).getTime(), y: parseFloat(r.Volume.toFixed(4)) }));
const colors = rows.map(r => r.Close >= r.Open ? '#1de9a8' : '#f04060');
const borders = rows.map(r => r.Close >= r.Open ? '#0db87e' : '#c0243e');
if (volInst) volInst.destroy();

const isArea = type === 'area';
volInst = new Chart(document.getElementById('vc'), {
type: isArea ? 'line' : type,
data: { datasets: [{
label: 'Volume', data: vData,
backgroundColor: type==='bar' ? colors : 'rgba(245,200,66,0.10)',
borderColor: type==='bar' ? borders : '#f5c842',
borderWidth: type==='bar' ? 1 : 1.5,
fill: isArea, tension: 0.3, pointRadius: 0
}]},
options: {
responsive: true, maintainAspectRatio: false, animation: { duration: 200 },
plugins: {
  legend: { display: false },
  tooltip: {
    backgroundColor: '#0d1220', borderColor: 'rgba(60,90,160,0.3)', borderWidth: 1,
    titleColor: '#5a7099', bodyColor: '#dce5f5',
    titleFont: { family: 'DM Mono', size: 11 }, bodyFont: { family: 'DM Mono', size: 11 },
    callbacks: { label: ctx => 'Vol: ' + ctx.raw.y.toFixed(4) }
  },
  zoom: {
    zoom: { wheel: { enabled: true, speed: 0.08 }, pinch: { enabled: true }, mode: 'x' },
    pan: { enabled: true, mode: 'x' }
  }
},
scales: {
  x: {
    type: 'timeseries',
    time: { unit: 'minute', displayFormats: { minute: 'HH:mm' } },
    ticks: { maxTicksLimit: 10, color: '#2e3e5c', font: { family: 'DM Mono', size: 10 } },
    grid: { display: false }, border: { color: 'rgba(60,90,160,0.2)' }
  },
  y: {
    position: 'right',
    ticks: { maxTicksLimit: 4, color: '#2e3e5c', font: { family: 'DM Mono', size: 10 } },
    grid: { color: 'rgba(60,90,160,0.07)' }, border: { color: 'rgba(60,90,160,0.2)' }
  }
}
}
});
}

function switchVol(type, btn) {
volType = type;
document.querySelectorAll('.vtab').forEach(t => t.classList.remove('active'));
btn.classList.add('active');
if (currentData.length) buildVol(currentData, volType);
}

/* ── Table ── */
function buildTable(rows, pair) {
const d = dec(pair);
const mult = d >= 5 ? 10000 : 100;
const tbody = document.getElementById('tableBody');
tbody.innerHTML = '';
rows.forEach(r => {
const bull = r.Close >= r.Open;
const chg = r.Close - r.Open;
const pct = (chg / r.Open * 100);
const tr = document.createElement('tr');
tr.innerHTML =
`<td>${r.UTC.replace('T',' ').replace('Z','')}</td>` +
`<td>${fmt(r.Open, d)}</td>` +
`<td class="bull">${fmt(r.High, d)}</td>` +
`<td class="bear">${fmt(r.Low, d)}</td>` +
`<td class="${bull?'bull':'bear'}">${fmt(r.Close, d)}</td>` +
`<td><span class="pill ${bull?'pill-up':'pill-dn'}">${chg>=0?'+':''}${fmt(chg,d)} (${pct.toFixed(2)}%)</span></td>` +
`<td>${r.Volume.toFixed(4)}</td>` +
`<td>${(r.Spread * mult).toFixed(1)}</td>` +
`<td><div class="dir-cell ${bull?'bull':'bear'}">${bull?'▲ Bull':'▼ Bear'}</div></td>`;
tbody.appendChild(tr);
});
document.getElementById('tableEmpty').style.display = 'none';
document.getElementById('dataTable').style.display = 'table';
document.getElementById('rowCount').textContent = rows.length + ' records';
document.getElementById('dlCsv').disabled = false;
document.getElementById('dlJson').disabled = false;
}

/* ── Download ── */
function downloadFile(fmt) {
if (!currentData.length) return;
const { pair, date, hour, tf } = currentMeta;
const fname = `${pair}_${date}_${hour}h_${tf}min.${fmt}`;
if (fmt === 'json') {
trigger(JSON.stringify(currentData, null, 2), fname, 'application/json');
} else {
const d = dec(pair);
const mult = d >= 5 ? 10000 : 100;
const cols = ['UTC','Open','High','Low','Close','Volume','Spread_pips'];
const lines = [cols.join(','), ...currentData.map(r =>
[r.UTC, fmt2(r.Open,d), fmt2(r.High,d), fmt2(r.Low,d), fmt2(r.Close,d),
 r.Volume.toFixed(6), (r.Spread*mult).toFixed(1)].join(',')
)];
trigger(lines.join('\n'), fname, 'text/csv');
}
}
function fmt2(n, d) { return n.toFixed(d); }
function trigger(content, filename, mime) {
const a = document.createElement('a');
a.href = URL.createObjectURL(new Blob([content], { type: mime }));
a.download = filename; a.click(); URL.revokeObjectURL(a.href);
}

/* ── Load ── */
async function loadData() {
const pair = document.getElementById('pair').value;
const date = document.getElementById('date').value;
const hour = document.getElementById('hour').value;
const tf   = currentTf;
if (!date) { setStatus('Please select a date.', true); return; }

const btn = document.getElementById('loadBtn');
btn.disabled = true; btn.textContent = '⏳ Loading…';
document.getElementById('dlCsv').disabled = true;
document.getElementById('dlJson').disabled = true;
setStatus('<span class="spinner"></span> Fetching tick data from Dukascopy…');

try {
const res = await fetch(`/api/data?pair=${pair}&date=${date}&hour=${hour}&tf=${tf}`);
const data = await res.json();
if (data.error) { setStatus('⚠ ' + data.error, true); btn.disabled = false; btn.textContent = '▶ Load Data'; return; }

currentData = data;
currentMeta = { pair, date, hour, tf };

const label = pair.slice(0,3) + '/' + pair.slice(3);
document.getElementById('chartPair').textContent = label;
document.getElementById('chartSub').textContent =
`${tf}MIN CANDLESTICK · ${date} ${hour}:00 UTC · SCROLL TO ZOOM · DRAG TO PAN`;

setMetrics(data, pair);
buildCandle(data, pair);
buildVol(data, volType);
buildTable(data, pair);

const first = data[0].UTC.slice(11,16), last = data[data.length-1].UTC.slice(11,16);
setStatus(`✓ ${data.length} candles loaded — ${first}–${last} UTC — Dukascopy feed`);
} catch(e) {
setStatus('✕ Request failed: ' + e.message, true);
}
btn.disabled = false; btn.textContent = '▶ Load Data';
}

