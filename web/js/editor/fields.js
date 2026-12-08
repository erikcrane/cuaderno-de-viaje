// Piezas de formulario que comparten las secciones del editor.
import { h } from '../dom.js';

// Etiqueta + control + ayuda opcional.
export const field = (label, control, help) =>
  h('label', { class: 'field' }, h('span', {}, label), control, help && h('small', {}, help));

export const input = (name, value, attrs = {}) => h('input', { name, value: value ?? '', ...attrs });

export const textarea = (name, value, rows = 3) => {
  const el = h('textarea', { name, rows });
  el.value = value ?? '';
  return el;
};

// Lista de textos (consejos, avisos…): una línea por elemento.
export const linesArea = (name, list) => textarea(name, (list || []).join('\n'), Math.max(2, (list || []).length + 1));
export const readLines = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);

// Texto vacío → null (como en trip.json).
export const orNull = (text) => (text ?? '').trim() || null;

// Aviso bajo el botón Guardar. Se crea una vez por sección para que siga visible al repintarse tras guardar.
export function notice() {
  const el = h('p', { class: 'form-message', role: 'status' });
  el.say = (text, isError = false) => {
    el.textContent = text;
    el.classList.toggle('error', isError);
  };
  return el;
}
