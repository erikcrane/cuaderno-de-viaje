// Editor · ficha de una película o serie: título, título original y tipo, y los lugares donde sale (solo para verlos:
// se ponen y se quitan en la ficha de cada lugar). Borrar el título lo quita también de esos lugares.
import { h } from '../dom.js';
import * as store from '../store.js';
import { saveTrip } from './save.js';
import { findMedia, similarMedia, mediaTags, addMedia, ensureTag } from './mediaField.js';
import { field, input, orNull, notice } from './fields.js';

const message = notice();

// onDone(id): abrir la ficha de ese título, o volver a la lista con null.
export function titleForm(id, { onDone }) {
  const trip = store.getTrip();
  const m = trip.media.find((x) => x.id === id) || {};
  const isNew = !id;
  const tags = mediaTags(trip.tags);
  const seen = trip.places.flatMap((p) => (p.media || []).filter((x) => x.id === id).map((x) => ({ p, note: x.note })));
  message.say('');

  const form = h('form', { class: 'editor-form', onsubmit: submit },
    h('button', { type: 'button', class: 'btn small back', onclick: () => onDone(null) }, '← Volver a la lista'),
    h('h2', {}, isNew ? 'Nuevo título' : m.title),
    field('Título', input('title', m.title, { required: true, maxlength: 200, placeholder: 'p. ej. Desayuno con diamantes' })),
    field('Título original', input('original', m.original, { maxlength: 200, placeholder: 'p. ej. Breakfast at Tiffany\'s' }),
      'Opcional. Sale entre paréntesis junto al título.'),
    field('Tipo', h('select', { name: 'tag' }, tags.map((t) => h('option', { value: t.id, selected: t.id === m.tag }, t.label)))),
    !isNew && h('div', { class: 'field' }, h('span', {}, 'Lugares'),
      seen.length
        ? h('ul', { class: 'title-places' }, seen.map(({ p, note }) => {
          const day = store.place(p.id).day;
          return h('li', {}, h('strong', {}, p.name),
            h('span', { class: 'muted' }, [day ? ` · Día ${day}` : ' · Sin asignar', note && ` · ${note}`].join('')));
        }))
        : h('p', { class: 'muted' }, 'Ninguno: sale como «sin localización».'),
      h('small', {}, 'Para añadirlo a un lugar o quitarlo, abre la ficha del lugar en Lugares.')),
    h('div', { class: 'form-actions' },
      h('button', { class: 'btn primary' }, isNew ? 'Crear' : 'Guardar'),
      !isNew && h('button', { type: 'button', class: 'btn danger', onclick: remove }, 'Borrar título'),
      message),
  );
  return form;

  async function submit(e) {
    e.preventDefault();
    const data = new FormData(form);
    const title = data.get('title').trim();
    const original = orNull(data.get('original'));
    const tag = data.get('tag');
    const same = findMedia(trip.media, title);
    if (same && same.id !== id) return message.say(`Ya existe «${same.title}».`, true);
    const like = similarMedia(title).filter((t) => t !== m.title);
    if (isNew && like.length && !confirm(`Se parece a ${like.map((t) => `«${t}»`).join(' y ')}. ¿Creo «${title}» igualmente?`)) return;
    message.say('Guardando…');
    let savedId = id;
    const problem = await saveTrip((copy) => {
      if (isNew) savedId = addMedia(copy, title, tag, original).id;
      else {
        Object.assign(copy.media.find((x) => x.id === id), { title, original, tag });
        ensureTag(copy, tag);
      }
    });
    if (!problem && isNew) onDone(savedId);
    message.say(problem || (isNew ? 'Creado.' : 'Guardado.'), Boolean(problem));
  }

  async function remove() {
    const n = seen.length;
    const where = n ? ` Se quitará también de ${n === 1 ? '1 lugar' : `${n} lugares`}.` : '';
    if (!confirm(`¿Borrar «${m.title}»?${where} (queda una copia en el historial)`)) return;
    const problem = await saveTrip((copy) => {
      copy.media = copy.media.filter((x) => x.id !== id);
      copy.places.forEach((p) => { if (p.media) p.media = p.media.filter((x) => x.id !== id); });
    });
    if (problem) return message.say(problem, true);
    onDone(null);
  }
}
