// Pantalla "Viajes": cubre toda la web, lista los viajes de trips/index.json que puede ver el usuario
// y abre el elegido (?trip=<id>). "Volver" la cierra sin cambiar nada. Los editores pueden crear un viaje vacío.
import { h, slug } from '../dom.js';
import { createTrip } from '../api.js';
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
      store.canEdit() && newTripForm((id) => { location.href = href(id); }),
    ),
  );
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  overlay.querySelector('.trip-back').focus();
}

// "+ Nuevo viaje": título, destino e identificador (sale del título; es el nombre de su carpeta y va en la dirección).
function newTripForm(open) {
  const title = h('input', { name: 'title', required: true, maxlength: 200, placeholder: 'Japón 2027' });
  const id = h('input', { name: 'id', required: true, pattern: '[a-z0-9\\-]+', maxlength: 60, placeholder: 'japon-2027' });
  const destination = h('input', { name: 'destination', placeholder: 'Japón' });
  const message = h('p', { class: 'form-message', role: 'status' });
  let idTouched = false;
  title.addEventListener('input', () => { if (!idTouched) id.value = slug(title.value); });
  id.addEventListener('input', () => { idTouched = true; });

  const form = h('form', { class: 'editor-form new-trip', hidden: true, onsubmit: submit },
    h('label', { class: 'field' }, h('span', {}, 'Título'), title),
    h('label', { class: 'field' }, h('span', {}, 'Destino'), destination),
    h('label', { class: 'field' }, h('span', {}, 'Identificador'), id,
      h('small', {}, 'Minúsculas, números y guiones. Es el nombre de su carpeta en el servidor y va en la dirección (…/japon-2027/). No se puede cambiar después.')),
    h('div', { class: 'form-actions' }, h('button', { class: 'btn primary' }, 'Crear viaje'), message));
  const toggle = h('button', { type: 'button', class: 'btn', onclick: () => { form.hidden = false; toggle.hidden = true; title.focus(); } },
    '+ Nuevo viaje');
  return h('div', { class: 'new-trip-box' }, toggle, form);

  async function submit(e) {
    e.preventDefault();
    message.classList.remove('error');
    message.textContent = 'Creando…';
    try {
      const created = await createTrip({ id: id.value, title: title.value.trim(), destination: destination.value.trim() });
      if (created.visible) return open(created.id);
      message.textContent = `Creado. Tu usuario solo ve los viajes de su lista en acceso.json: añade "${created.id}" para verlo.`;
    } catch (err) {
      message.classList.add('error');
      message.textContent = err instanceof TypeError ? 'Sin conexión: no se ha creado.' : err.message;
    }
  }
}
