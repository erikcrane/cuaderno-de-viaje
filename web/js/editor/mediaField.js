// Ficha del lugar · películas y series (las etiquetas del viaje). En cada fila se escribe el título: salen los que ya
// existen para elegir uno; si es nuevo, aparece un desplegable para decir de qué tipo es y se crea al guardar la ficha.
import { h, norm, slug } from '../dom.js';
import * as store from '../store.js';
import { orNull } from './fields.js';

// Tipos que se ofrecen siempre, además de los del viaje. Al guardar el primer título de uno, se añade al viaje.
// Provisional: cómo personalizar los tipos de cada viaje se decidirá al preparar otro viaje.
const DEFAULT_TAGS = [
  { id: 'peliculas', label: 'Películas', icon: 'clapper', color: '#B4472F' },
  { id: 'series', label: 'Series', icon: 'tv', color: '#6A3FB5' },
];

// Para comparar títulos da igual mayúsculas, acentos, espacios, guiones y signos: "Tienes un e-mail" = "Tienes un email".
const key = (title) => norm(title).replace(/[^a-z0-9]/g, '');
export const findMedia = (list, title) => list.find((m) => key(m.title) === key(title));
// Títulos que se parecen (uno contiene al otro): "Spider-Man" → "Spider-Man (saga)".
export const similarMedia = (title) => store.getTrip().media
  .filter((m) => key(title).length > 2 && (key(m.title).includes(key(title)) || key(title).includes(key(m.title))))
  .map((m) => m.title);

// Tipos que se pueden elegir: las etiquetas del viaje y, si faltan, Películas y Series.
export const mediaTags = (tripTags) => [...tripTags, ...DEFAULT_TAGS.filter((d) => !tripTags.some((t) => t.id === d.id))];

// Devuelve { el, read }. read() → filas con título: [{ title, tag, note, isNew }].
export function mediaField(links) {
  const { media } = store.getTrip();
  const tags = mediaTags(store.getTrip().tags);
  const tagLabel = (id) => tags.find((t) => t.id === id)?.label;
  const titles = h('datalist', { id: 'titulos-lugar' }, [...media].sort((a, b) => a.title.localeCompare(b.title, 'es'))
    .map((m) => h('option', { value: m.title, label: tagLabel(m.tag) || '' })));
  const rows = h('div', { class: 'media-rows' }, links.map((l) => row(media.find((m) => m.id === l.id)?.title, l.note)));

  function row(title = '', note = '') {
    const input = h('input', { class: 'media-title', list: 'titulos-lugar', value: title ?? '', placeholder: 'Escribe o elige un título', 'aria-label': 'Título' });
    const tag = h('select', { 'aria-label': 'Tipo del título nuevo', title: 'Título nuevo: ¿de qué tipo es?' },
      tags.map((t) => h('option', { value: t.id }, t.label)));
    const scene = h('input', { value: note ?? '', placeholder: 'Escena (opcional)', 'aria-label': 'Escena' });
    // El tipo solo se pregunta si el título escrito no existe todavía.
    const update = () => { tag.hidden = !input.value.trim() || Boolean(findMedia(media, input.value)); };
    input.addEventListener('input', update);
    update();
    const el = h('div', { class: 'media-row' }, input, tag, scene,
      h('button', { type: 'button', class: 'btn icon', 'aria-label': 'Quitar', onclick: () => el.remove() }, '×'));
    el.read = () => ({ title: input.value.trim(), tag: tag.value || null, note: orNull(scene.value), isNew: !findMedia(media, input.value) });
    return el;
  }

  const read = () => [...rows.children].map((r) => r.read()).filter((r) => r.title);
  const el = h('div', { class: 'field' }, h('span', {}, 'Películas y series'), titles, rows,
    h('button', { type: 'button', class: 'btn small', onclick: () => rows.append(row()) }, '+ Añadir película o serie'));
  return { el, read };
}

// Dentro del guardado: crea en el viaje (copy) los títulos nuevos y devuelve los enlaces del lugar [{ id, note }].
export function linkMedia(copy, rows) {
  return rows.map((r) => ({ id: (findMedia(copy.media, r.title) || addMedia(copy, r.title, r.tag)).id, note: r.note }));
}

// Dentro del guardado: añade un título al viaje (copy) con un id sacado del título, que no cambia después.
export function addMedia(copy, title, tag, original = null) {
  const base = slug(title) || 'titulo';
  let id = base;
  for (let n = 2; copy.media.some((x) => x.id === id); n++) id = `${base}-${n}`;
  const m = { id, title, original, tag };
  copy.media.push(m);
  ensureTag(copy, tag);
  return m;
}

// Si el tipo es Películas o Series y el viaje aún no lo tiene (primer título de ese tipo), se añade.
export function ensureTag(copy, tag) {
  const def = DEFAULT_TAGS.find((t) => t.id === tag);
  if (def && !copy.tags.some((t) => t.id === def.id)) copy.tags.push({ ...def });
}
