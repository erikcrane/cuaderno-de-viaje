// Página de inicio de sesión: entrar y pedir el enlace de recuperación.
const form = document.getElementById('login');
const message = document.getElementById('message');
const params = new URLSearchParams(location.search);

async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cuaderno' },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, data: await res.json() };
}

function show(text, ok = false) {
  message.textContent = text;
  message.classList.toggle('ok', ok);
}

// Vuelve a la página de la que venía, pero solo si es de esta misma web.
function goBack() {
  const next = new URL(params.get('next') || './', location.href);
  location.href = next.origin === location.origin ? next.href : './';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(form);
  try {
    const res = await post('api/login.php', { user: data.get('user'), password: data.get('password'), remember: data.has('remember') });
    if (res.ok) goBack();
    else show(res.data.error);
  } catch {
    show('No se ha podido conectar con el servidor.');
  }
});

document.getElementById('forgot').addEventListener('click', async () => {
  const user = form.elements.user.value.trim();
  if (!user) return show('Escribe tu usuario y vuelve a pulsar.');
  const trip = new URL(params.get('next') || './', location.href).searchParams.get('trip');
  try {
    const res = await post('api/recover.php', { user, trip });
    show(res.data.message || res.data.error, res.ok);
  } catch {
    show('No se ha podido conectar con el servidor.');
  }
});
