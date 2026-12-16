// Editor · ficha de un tema de consejos: su título y sus consejos (título, texto y nota opcional), con ↑ ↓ para
// ordenarlos, ✕ para quitarlos y "+ Añadir consejo". Nada se guarda hasta "Guardar".
import { h, slug } from '../dom.js';
import * as store from '../store.js';
import { saveTrip } from './save.js';
import { field, input, orNull, notice } from './fields.js';

const message = notice();

// id a partir del título ("Comer bien" → "comer-bien"), sin repetir uno que ya exista. No cambia después.
function newId(title, topics) {
  const base = slug(title) || 'tema';
  let id = base;
  for (let n = 2; topics.some((s) => s.id === id); n++) id = `${base}-${n}`;
  return id;
}

// onDone(id): abrir la ficha de ese tema, o volver a la lista con null.
export function adviceForm(id, { onDone }) {
  const topics = store.getTrip().advice;
  const topic = topics.find((s) => s.id === id) || { items: [] };
  const isNew = !id;
  // Cada fila guarda el consejo original (item), para no perder campos que el editor no conoce.
  const rows = topic.items.map((item) => ({ item, title: item.title || '', text: item.text || '', note: item.note || '' }));
  if (!rows.length) rows.push(emptyRow());
  const list = h('ol', { class: 'advice-rows' });
  message.say('');

  function keepTyped() {
    list.querySelectorAll(':scope > li').forEach((li, i) => {
      for (const key of ['title', 'text', 'note']) rows[i][key] = li.querySelector(`[data-key="${key}"]`).value;
    });
  }

  function change(fn) {
    keepTyped();
    fn();
    paint();
  }

  function paint() {
    const btn = (label, text, disabled, fn) => h('button', { type: 'button', class: 'btn icon small', 'aria-label': label,
      disabled, onclick: () => change(fn) }, text);
    const swap = (i, j) => () => { [rows[i], rows[j]] = [rows[j], rows[i]]; };
    list.replaceChildren(...rows.map((r, i) => h('li', { class: 'advice-row' },
      h('div', { class: 'advice-fields' },
        input('', r.title, { 'data-key': 'title', placeholder: 'Título (p. ej. «Tope semanal»)', 'aria-label': `Título del consejo ${i + 1}` }),
        textBox('text', r.text, 2, 'Texto', `Texto del consejo ${i + 1}`),
        textBox('note', r.note, 1, 'Nota (opcional): una aclaración', `Nota del consejo ${i + 1}`)),
      h('div', { class: 'advice-buttons' },
        btn('Subir', '↑', i === 0, swap(i, i - 1)),
        btn('Bajar', '↓', i === rows.length - 1, swap(i, i + 1)),
        btn('Quitar', '✕', false, () => rows.splice(i, 1))))));
  }
  paint();

  const form = h('form', { class: 'editor-form', onsubmit: submit },
    h('button', { type: 'button', class: 'btn small back', onclick: () => onDone(null) }, '← Volver a la lista'),
    h('h2', {}, isNew ? 'Nuevo tema' : topic.title),
    field('Tema', input('title', topic.title, { required: true, maxlength: 200, placeholder: 'p. ej. Transporte y metro' })),
    h('div', { class: 'field' }, h('span', {}, 'Consejos'), list,
      h('button', { type: 'button', class: 'btn small', onclick: () => change(() => rows.push(emptyRow())) }, '+ Añadir consejo'),
      h('small', {}, 'Las filas vacías no se guardan. El título es obligatorio; el texto y la nota, no.')),
    h('div', { class: 'form-actions' },
      h('button', { class: 'btn primary' }, isNew ? 'Crear' : 'Guardar'),
      !isNew && h('button', { type: 'button', class: 'btn danger', onclick: remove }, 'Borrar tema'),
      message),
  );
  return form;

  async function submit(e) {
    e.preventDefault();
    keepTyped();
    const filled = rows.filter((r) => r.title.trim() || r.text.trim() || r.note.trim());
    if (filled.some((r) => !r.title.trim())) return message.say('Falta el título de algún consejo.', true);
    const items = filled.map((r) => {
      const item = { ...r.item, title: r.title.trim(), text: r.text.trim() };
      delete item.note;
      const note = orNull(r.note);
      return note ? { ...item, note } : item;
    });
    const title = new FormData(form).get('title').trim();
    const savedId = isNew ? newId(title, topics) : id;
    message.say('Guardando…');
    const problem = await saveTrip((trip) => {
      if (isNew) trip.advice.push({ id: savedId, title, items });
      else Object.assign(trip.advice.find((s) => s.id === id), { title, items });
    });
    if (!problem && isNew) onDone(savedId);
    message.say(problem || (isNew ? 'Creado.' : 'Guardado.'), Boolean(problem));
  }

  async function remove() {
    const n = topic.items.length;
    const what = n ? ` y sus ${n === 1 ? 'un consejo' : `${n} consejos`}` : '';
    if (!confirm(`¿Borrar el tema «${topic.title}»${what}? (queda una copia en el historial)`)) return;
    const problem = await saveTrip((trip) => { trip.advice = trip.advice.filter((s) => s.id !== id); });
    if (problem) return message.say(problem, true);
    onDone(null);
  }
}

const emptyRow = () => ({ item: {}, title: '', text: '', note: '' });

// Cuadro de texto con tantas líneas como pide lo escrito (unos 60 caracteres por línea), como mínimo minRows.
function textBox(key, value, minRows, placeholder, label) {
  const rows = Math.max(minRows, Math.ceil(value.length / 60));
  const el = h('textarea', { 'data-key': key, rows, placeholder, 'aria-label': label });
  el.value = value;
  return el;
}
