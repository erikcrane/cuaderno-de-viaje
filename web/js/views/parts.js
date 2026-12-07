// Piezas pequeñas que comparten varias vistas.
import { h, mapsUrl } from '../dom.js';
import { photoUrl } from '../api.js';
import * as store from '../store.js';

export const where = (p) => (p.day ? `Día ${p.day}` : 'Sin asignar');

// Foto de un lugar: la de su carpeta (fotos/<id>.jpg) o, si no hay, el enlace de "image". size: thumb | full.
export function photo(id, image, size, className) {
  const { meta, photos } = store.getTrip();
  const file = photos?.[id]?.[0];
  const src = file ? photoUrl(meta.id, file, size) : image;
  return src ? h('img', { class: className, src, alt: '', loading: 'lazy' }) : null;
}

export function formatDate(iso) {
  return new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${iso}T12:00:00Z`));
}

export function accommodationCard() {
  const a = store.accommodation();
  return h('div', { class: 'stay' },
    photo('alojamiento', a.image, 'thumb', 'stay-photo') || h('span', { class: 'stay-icon', 'aria-hidden': 'true' }, '⌂'),
    h('div', {},
      h('div', { class: 'eyebrow' }, 'Alojamiento · punto de partida'),
      h('strong', {}, a.name),
      h('div', { class: 'muted' }, a.address)),
    h('a', { class: 'btn small', href: mapsUrl(a, store.getTrip().meta.destination), target: '_blank', rel: 'noopener' }, 'Maps ↗'));
}

export function progress(done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return h('div', { class: 'progress' },
    h('div', { class: 'bar' }, h('div', { style: `width:${pct}%` })),
    h('span', {}, `${done}/${total} visitados`));
}

export function filters() {
  const options = [['all', 'Todos'], ['pending', 'Pendientes'], ['done', 'Hechos']];
  return h('div', { class: 'filters', role: 'group', 'aria-label': 'Filtro' },
    options.map(([value, label]) => h('button', {
      type: 'button',
      class: store.ui.filter === value ? 'chip active' : 'chip',
      'aria-pressed': String(store.ui.filter === value),
      onclick: () => { store.ui.filter = value; store.emit(); },
    }, label)));
}

export function mediaChips(p) {
  if (!p.media.length) return null;
  return h('ul', { class: 'chips' }, p.media.map(({ id, note }) => {
    const m = store.media(id);
    const color = store.tag(m?.tag)?.color;
    return h('li', { class: 'chip-media', style: color ? `--c:${color}` : null, title: note || null }, m ? m.title : id);
  }));
}
