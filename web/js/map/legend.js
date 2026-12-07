// Panel de capas flotante sobre el mapa: días, modos de transporte (leyenda) y capas secundarias.
import { h } from '../dom.js';
import * as store from '../store.js';

let body;

export function mountLegend(container, onFit) {
  body = h('div', { class: 'legend-body' });
  container.append(
    h('details', { class: 'legend', open: matchMedia('(min-width: 900px)').matches }, h('summary', {}, 'Capas'), body),
    h('button', { type: 'button', class: 'btn fit', onclick: onFit }, 'Encuadrar'),
  );
}

const toggle = (fn) => () => { fn(); store.emit(); };

function check(label, checked, onchange, swatch) {
  return h('label', { class: 'legend-row' },
    h('input', { type: 'checkbox', checked, onchange }),
    swatch && h('span', { class: 'swatch', style: swatch }),
    label);
}

export function renderLegend() {
  const { ui } = store;
  const trip = store.getTrip();
  const days = store.days();
  const all = days.every((d) => ui.visibleDays.has(d.n));
  const flip = (set, value) => (set.has(value) ? set.delete(value) : set.add(value));

  body.replaceChildren(...[
    h('div', { class: 'legend-title' }, 'Días'),
    h('div', { class: 'legend-days' },
      days.map((d) => h('button', {
        type: 'button',
        class: ui.visibleDays.has(d.n) ? 'day-btn on' : 'day-btn',
        style: `--c:${d.color}`,
        'aria-pressed': String(ui.visibleDays.has(d.n)),
        onclick: toggle(() => flip(ui.visibleDays, d.n)),
      }, d.n)),
      h('button', {
        type: 'button', class: 'day-btn all',
        onclick: toggle(() => { ui.visibleDays = all ? new Set() : new Set(days.map((d) => d.n)); }),
      }, all ? 'Ninguno' : 'Todos')),
    h('div', { class: 'legend-title' }, 'Desplazamiento'),
    trip.transportModes.map((m) => h('div', { class: 'legend-row' }, modeSample(m), m.label)),
    h('div', { class: 'legend-title' }, 'Capas'),
    trip.tags.map((t) => check(t.label, ui.visibleTags.has(t.id), toggle(() => flip(ui.visibleTags, t.id)), `background:${t.color}`)),
    check('Sin asignar', ui.showUnassigned, toggle(() => { ui.showUnassigned = !ui.showUnassigned; }), 'background:var(--unassigned);transform:rotate(45deg) scale(.8)'),
    check('Alojamiento', ui.showAccommodation, toggle(() => { ui.showAccommodation = !ui.showAccommodation; }), 'background:#1B1F24'),
  ].flat());
}

function modeSample(mode) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '36');
  svg.setAttribute('height', '10');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(svg.namespaceURI, 'line');
  Object.entries({ x1: 2, y1: 5, x2: 34, y2: 5, stroke: '#1B1F24', 'stroke-width': mode.weight, 'stroke-dasharray': mode.dash || '', 'stroke-linecap': 'round' })
    .forEach(([k, v]) => line.setAttribute(k, v));
  svg.append(line);
  return svg;
}
