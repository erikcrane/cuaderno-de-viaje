// Datos generales · días del viaje: cuántos son, el título de cada uno (opcional; sale en la vista del día) y su
// posición: con ↑ ↓ un día se intercambia con el de al lado, con todos sus lugares. Nada se guarda hasta "Guardar".
import { h } from '../dom.js';
import { field, input } from './fields.js';

const MAX_DAYS = 60;

// Devuelve { el, read }. read() → { titles, moves }: titles, un título por día (su longitud es el número de días);
// moves, qué número tendrá cada día de antes ({ 3: 2, 2: 3 }; si un día se quita, no aparece).
export function daysField(days) {
  // Cada casilla recuerda de qué día venía (from), para saber adónde van sus lugares.
  const entries = days.map((d, i) => ({ title: d.title || '', from: i + 1 }));
  const list = h('ol', { class: 'day-titles' });
  const count = input('dayCount', entries.length, { type: 'number', min: 1, max: MAX_DAYS, required: true, oninput: fill });

  function keepTyped() {
    list.querySelectorAll('input').forEach((el, i) => { entries[i].title = el.value; });
  }

  function swap(i, j) {
    keepTyped();
    [entries[i], entries[j]] = [entries[j], entries[i]];
    paint();
  }

  // Ajusta las casillas al número de días: añade vacías al final o quita las últimas.
  function fill() {
    keepTyped();
    const n = Math.min(MAX_DAYS, Math.max(1, Number(count.value) || 1));
    while (entries.length < n) entries.push({ title: '', from: null });
    entries.length = n;
    paint();
  }

  function paint() {
    const arrow = (label, i, j) => h('button', { type: 'button', class: 'btn icon small', 'aria-label': label,
      disabled: j < 0 || j >= entries.length, onclick: () => swap(i, j) }, label === 'Subir' ? '↑' : '↓');
    list.replaceChildren(...entries.map((e, i) => h('li', {},
      h('span', { class: 'day-n' }, `${i + 1}.`),
      h('input', { value: e.title, 'aria-label': `Título del Día ${i + 1}`, placeholder: `Día ${i + 1}: qué se hace (opcional)` }),
      arrow('Subir', i, i - 1),
      arrow('Bajar', i, i + 1))));
  }
  fill();

  function read() {
    keepTyped();
    const moves = {};
    entries.forEach((e, i) => { if (e.from) moves[e.from] = i + 1; });
    return { titles: entries.map((e) => e.title.trim()), moves };
  }

  const el = h('div', { class: 'editor-block' },
    field('Número de días', count, 'Si quitas días, sus lugares pasan a Sin asignar.'),
    h('div', { class: 'field' }, h('span', {}, 'Título de cada día'), list,
      h('small', {}, '↑ ↓ cambian un día de sitio con el de al lado, con todos sus lugares.')));
  return { el, read };
}
