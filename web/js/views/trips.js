// Pantalla "Viajes": cubre toda la web, lista los viajes de trips/index.json que puede ver el usuario
// y abre el elegido (?trip=<id>). "Volver" la cierra sin cambiar nada.
import { h } from '../dom.js';
import * as store from '../store.js';

export function openTripPicker() {
  const { meta, trips = [] } = store.getTrip();
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  // En una dirección bonita (/nyc-2026/) se enlaza a la hermana (../japon-2027/); si no, con ?trip=.
  const pretty = location.pathname.endsWith(`/${meta.id}/`);
  const href = (id) => pretty ? `../${encodeURIComponent(id)}/` : `./?trip=${encodeURIComponent(id)}`;
  const item = (t) => t.id === meta.id
    ? h('li', {}, h('button', { type: 'button', class: 'trip-item current', onclick: close }, t.title, h('small', {}, 'Abierto ahora')))
    : h('li', {}, h('a', { class: 'trip-item', href: href(t.id) }, t.title));

  const overlay = h('div', { class: 'trip-picker', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Elegir viaje' },
    h('div', { class: 'trip-picker-box' },
      h('button', { type: 'button', class: 'btn trip-back', onclick: close }, '← Volver'),
      h('h2', {}, 'Viajes'),
      h('ul', {}, ...trips.map(item)),
    ),
  );
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  overlay.querySelector('.trip-back').focus();
}
