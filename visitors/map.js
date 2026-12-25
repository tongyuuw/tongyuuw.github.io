const svg = document.querySelector('#atlas');
const hint = document.querySelector('#hint');
const tooltip = document.querySelector('#tooltip');
const views = document.querySelector('#views');
const since = document.querySelector('#since');
const fmt = new Intl.NumberFormat('en-US');
const ns = 'http://www.w3.org/2000/svg';
const places = new Map();
let active;
let lastData;

function hide() {
  active?.classList.remove('active');
  active = null;
  tooltip.hidden = true;
}

function show(group, event) {
  if (!group.classList.contains('visited')) return;
  if (active !== group) {
    hide();
    active = group;
    group.classList.add('active');
    tooltip.textContent = group.getAttribute('aria-label');
    tooltip.hidden = false;
  }
  const box = svg.getBoundingClientRect();
  const [x, y] = event && event.clientX !== undefined
    ? [event.clientX - box.left, event.clientY - box.top]
    : [(Number(group.dataset.x) + 4) * box.width / 1408,
       (Number(group.dataset.y) + 4) * box.height / 561];
  const w = tooltip.offsetWidth, h = tooltip.offsetHeight;
  tooltip.style.left = Math.max(0, Math.min(box.width - w, x - w / 2)) + 'px';
  tooltip.style.top = (y < h + 14 ? y + 14 : y - h - 12) + 'px';
}

// Derived from Natural Earth Admin 0, 1:50m. Tiny visited regions get an extra dot.
function draw({ regions }) {
  const fragment = document.createDocumentFragment();
  for (const [code, name, x, y, tiny, outline] of regions) {
    const group = document.createElementNS(ns, 'g');
    group.classList.add('land');
    group.dataset.x = x;
    group.dataset.y = y;
    group.dataset.region = code;
    group.setAttribute('aria-hidden', 'true');
    if (outline) {
      const polygon = document.createElementNS(ns, 'path');
      polygon.setAttribute('d', outline);
      group.append(polygon);
    }
    places.set(code, { group, name, x, y, tiny });
    fragment.append(group);
  }
  svg.append(fragment);
}

function highlight(region) {
  const {group, tiny, x, y} = region;
  group.removeAttribute('aria-hidden');
  group.classList.add('visited');
  group.setAttribute('tabindex', '0');
  group.setAttribute('role', 'img');
  if (tiny) {
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    dot.setAttribute('r', '5');
    const target = dot.cloneNode();
    target.classList.add('touch-target');
    group.append(dot, target);
    svg.append(group);
  }
  group.addEventListener('pointermove', e => show(group, e));
  group.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse' && group === active) hide();
  });
  group.addEventListener('focus', () => show(group));
  group.addEventListener('blur', () => { if (active === group) hide(); });
  group.addEventListener('click', e => show(group, e.detail ? e : null));
  group.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(group); }
  });
}

function render(data) {
  if (!Number.isSafeInteger(data.views) || data.views < 0 || !data.countries) {
    throw Error('Invalid visitor summary');
  }
  let highlighted = 0;
  for (const [code, count] of Object.entries(data.countries)) {
    const region = places.get(code);
    if (!region || !region.name || !Number.isSafeInteger(count) || count < 1) continue;
    const group = region.group;
    if (!group.classList.contains('visited')) highlight(region);
    const label = region.name + ' · ' + fmt.format(count) + (count === 1 ? ' visitor' : ' visitors');
    group.setAttribute('aria-label', label);
    if (group === active) tooltip.textContent = label;
    highlighted++;
  }
  views.textContent = fmt.format(data.views);
  if (data.since && /^\d{4}-\d{2}$/.test(data.since)) {
    const month = new Date(data.since + '-01T00:00:00Z');
    since.textContent = 'Since ' + month.toLocaleString('en-US', {
      month: 'long', year: 'numeric', timeZone: 'UTC'
    }) + ' · ';
  }
  hint.textContent = highlighted
    ? 'Hover over, tap or focus a highlighted country or region to see its visitor count.'
    : 'Countries and regions will light up as visitors arrive.';
  lastData = data;
}

async function update() {
  try {
    const res = await fetch('https://tongyuuw-visitors.pages.dev/map', {
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) throw Error('Summary unavailable');
    render(await res.json());
  } catch {
    hint.textContent = lastData ? 'Showing the last available counts.'
      : 'Visitor counts are temporarily unavailable. Please try again shortly.';
  }
}

document.addEventListener('pointerdown', e => { if (!active?.contains(e.target)) hide(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
window.addEventListener('resize', hide);
async function start() {
  const res = await fetch('world.json');
  if (!res.ok) throw Error('Map unavailable');
  draw(await res.json());
  await update();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  setInterval(() => { if (!document.hidden) update(); }, 60000);
}
start().catch(() => { hint.textContent = 'The map could not load. Please refresh the page.'; });
