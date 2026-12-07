// Tarjeta de un lugar: casilla de visitado, datos, etiquetas, notas y acciones.
import { h, mapsUrl } from '../dom.js';
import * as store from '../store.js';
import { focus } from '../map/map.js';
import { mediaChips, photo, where } from './parts.js';

export function placeCard(p, { showWhere = false } = {}) {
  const inDay = p.day != null;
  const color = inDay ? store.days()[p.day - 1].color : null;
  return h('li', { class: p.done ? 'card done' : 'card' },
    inDay && h('label', { class: 'check', style: `--c:${color}` },
      h('span', { class: 'num' }, p.order),
      store.canEdit() && h('input', { type: 'checkbox', checked: p.done, 'aria-label': `Visitado: ${p.name}`, onchange: () => store.toggleDone(p.id) })),
    h('div', { class: 'card-body' },
      h('button', { type: 'button', class: 'name', onclick: () => focus(p.id) }, p.name),
      h('div', { class: 'meta' }, [p.zone, showWhere && where(p)].filter(Boolean).join(' · '), badges(p)),
      p.description && h('p', { class: 'desc' }, p.description),
      mediaChips(p),
      notes(p),
      actions(p, inDay)),
    photo(p.id, p.image, 'thumb', 'card-photo'));
}

function badges(p) {
  return [
    p.noLocation ? 'sin ubicación' : p.lat == null && 'sin coordenadas',
    p.postponedFrom && `pospuesto del Día ${p.postponedFrom}`,
  ].filter(Boolean).map((text) => h('span', { class: 'badge' }, text));
}

function notes(p) {
  const lines = [
    ...p.media.filter((m) => m.note).map((m) => `${store.media(m.id)?.title}: ${m.note}`),
    ...p.tips,
    ...p.warnings.map((w) => `⚠ ${w}`),
  ];
  if (!lines.length) return null;
  return h('details', { class: 'notes' }, h('summary', {}, 'Notas'), h('ul', {}, lines.map((l) => h('li', {}, l))));
}

function actions(p, inDay) {
  const maps = !p.noLocation && h('a', { class: 'btn small', href: mapsUrl(p, store.getTrip().meta.destination), target: '_blank', rel: 'noopener' }, 'Google Maps ↗');
  if (!store.canEdit()) return maps && h('div', { class: 'actions' }, maps);
  const dayOptions = store.days().map((d) => h('option', { value: d.n, selected: p.day === d.n }, `Día ${d.n}`));
  return h('div', { class: 'actions' },
    h('select', { 'aria-label': 'Mover a', onchange: (e) => store.moveTo(p.id, e.target.value ? Number(e.target.value) : null) },
      dayOptions, h('option', { value: '', selected: !inDay }, 'Sin asignar')),
    inDay && h('select', { 'aria-label': 'Cómo se llega', onchange: (e) => store.setMode(p.id, e.target.value) },
      store.getTrip().transportModes.map((m) => h('option', { value: m.id, selected: store.modeOf(p).id === m.id }, m.label))),
    inDay && h('button', { type: 'button', class: 'btn icon', 'aria-label': 'Subir', onclick: () => store.moveStep(p.id, -1) }, '↑'),
    inDay && h('button', { type: 'button', class: 'btn icon', 'aria-label': 'Bajar', onclick: () => store.moveStep(p.id, 1) }, '↓'),
    maps);
}
