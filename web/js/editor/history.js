// Editor · Historial: las versiones anteriores del viaje (cada guardado deja una copia de cómo estaba antes) y el botón
// para volver a una. Restaurar guarda una versión nueva, así que también se puede deshacer.
import { h } from '../dom.js';
import * as store from '../store.js';
import { fetchHistory } from '../api.js';
import { restoreVersion } from './save.js';
import { notice } from './fields.js';

const message = notice();
const when = (iso) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  .format(new Date(iso));

export function renderHistory() {
  message.say('');
  const list = h('ul', { class: 'item-list' }, h('li', { class: 'muted' }, 'Cargando…'));
  fetchHistory(store.getTrip().meta.id)
    .then((versions) => list.replaceChildren(...(versions.length
      ? versions.map(row)
      : [h('li', { class: 'muted' }, 'Aún no hay versiones anteriores: aparecen al guardar algo en el editor.')])))
    .catch((err) => list.replaceChildren(h('li', { class: 'muted' }, `No se ha podido cargar: ${err.message}`)));

  return h('div', { class: 'editor-block' },
    h('p', { class: 'muted' }, 'Cada vez que guardas algo en el editor, aquí queda cómo estaba el viaje justo antes ',
      '(las 100 últimas veces). Lo que cambias en las vistas de los días (mover, ↑ ↓, cómo se llega) deja una copia ',
      'como mucho cada 10 minutos. Restaurar vuelve a esa versión; la de ahora también queda aquí, así que se puede ',
      'deshacer. Lo marcado como visitado no cambia.'),
    message,
    list);
}

function row(v) {
  return h('li', { class: 'history-row' },
    h('span', {}, h('strong', {}, `Antes del cambio del ${when(v.date)}`), h('small', {}, ` · versión ${v.rev}`)),
    h('button', { type: 'button', class: 'btn small', onclick: () => restore(v) }, 'Restaurar'));
}

async function restore(v) {
  if (!confirm(`¿Volver a como estaba el viaje antes del cambio del ${when(v.date)}?`)) return;
  message.say('Restaurando…');
  const problem = await restoreVersion(v.file);
  message.say(problem || `Restaurado: el viaje está como antes del cambio del ${when(v.date)}.`, Boolean(problem));
}
