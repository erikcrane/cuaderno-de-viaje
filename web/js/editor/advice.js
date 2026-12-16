// Editor · Consejos (los generales del viaje, por temas): lista de temas con ↑ ↓ para ordenarlos y "+ Nuevo tema".
// Al elegir uno se abre su ficha (adviceForm.js). Los consejos de cada lugar se editan en su ficha de Lugares.
import { h } from '../dom.js';
import * as store from '../store.js';
import { refreshEditor } from './editor.js';
import { adviceForm } from './adviceForm.js';
import { saveTrip } from './save.js';
import { notice } from './fields.js';

const NEW = '#nuevo';
let openId = null; // null = la lista · NEW = tema nuevo · id = ficha de ese tema
const message = notice();

// Al entrar en la sección (o cambiar de vista) se ve la lista.
addEventListener('hashchange', () => { openId = null; });

function open(id) {
  openId = id;
  refreshEditor();
}

export function renderAdvice() {
  const topics = store.getTrip().advice;
  if (openId === NEW || topics.some((s) => s.id === openId)) {
    return adviceForm(openId === NEW ? null : openId, { onDone: open });
  }
  openId = null;
  message.say('');

  const arrow = (label, i, j) => h('button', { type: 'button', class: 'btn icon small', 'aria-label': `${label} «${topics[i].title}»`,
    disabled: j < 0 || j >= topics.length, onclick: () => swap(i, j) }, label === 'Subir' ? '↑' : '↓');
  const total = topics.reduce((n, s) => n + s.items.length, 0);

  return h('div', { class: 'places-editor' },
    h('div', { class: 'places-tools' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => open(NEW) }, '+ Nuevo tema')),
    h('p', { class: 'muted' }, `${topics.length} temas, ${total} consejos. Elige un tema para cambiar sus consejos; `
      + '↑ ↓ cambian el orden en que salen en la pestaña Consejos.'),
    h('ul', { class: 'item-list' }, topics.map((s, i) => h('li', { class: 'topic-row' },
      h('button', { type: 'button', class: 'item-btn', onclick: () => open(s.id) },
        h('strong', {}, s.title),
        h('small', {}, s.items.length === 1 ? '1 consejo' : `${s.items.length} consejos`)),
      arrow('Subir', i, i - 1),
      arrow('Bajar', i, i + 1)))),
    message);
}

// Intercambia dos temas y guarda al momento.
async function swap(i, j) {
  message.say('Guardando…');
  const problem = await saveTrip((trip) => {
    [trip.advice[i], trip.advice[j]] = [trip.advice[j], trip.advice[i]];
  });
  message.say(problem || '', Boolean(problem));
}
