<?php
// Sesiones, usuarios y límites de intentos. Usuarios y ajustes en privado/acceso.json.
require_once __DIR__ . '/_lib.php';

const MAX_FAILS = 5;          // intentos fallidos antes de bloquear
const LOCK_SECONDS = 900;     // 15 minutos de bloqueo

function config(): array
{
    $config = readJson(dataDir() . '/acceso.json');
    if (!$config) sendJson(['error' => 'Falta privado/acceso.json'], 500);
    return $config;
}

function findUser(string $name): ?array
{
    foreach (config()['users'] as $user) {
        if (strcasecmp($user['user'], $name) === 0) return $user;
    }
    return null;
}

// $remember: null = lo que diga la cookie cuaderno_recordar (puesta al entrar con "Recordarme").
function startSession(?bool $remember = null): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $days = config()['sessionDays'] ?? 30;
    $remember ??= !empty($_COOKIE['cuaderno_recordar']);
    $dir = dataDir() . '/sesiones';
    if (!is_dir($dir)) mkdir($dir, 0770, true);
    session_save_path($dir);
    session_name('cuaderno_sesion');
    ini_set('session.gc_maxlifetime', (string) ($days * 86400));
    session_set_cookie_params([
        'lifetime' => $remember ? $days * 86400 : 0,
        'path' => '/',
        'secure' => isHttps(),
        'httponly' => true,     // el JavaScript de la página no puede leer la cookie
        'samesite' => 'Lax',
    ]);
    session_start();
}

function isHttps(): bool
{
    return ($_SERVER['HTTPS'] ?? 'off') !== 'off' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

// Inicia sesión como $name. $remember: la cookie dura sessionDays; si no, hasta cerrar el navegador.
function logIn(string $name, bool $remember): void
{
    startSession($remember);
    session_regenerate_id(true); // id nuevo al entrar: evita reutilizar una sesión anterior
    $_SESSION['user'] = $name;
    $expires = $remember ? time() + (config()['sessionDays'] ?? 30) * 86400 : 1; // 1 = borrarla
    setcookie('cuaderno_recordar', '1', ['expires' => $expires, 'path' => '/', 'secure' => isHttps(),
        'httponly' => true, 'samesite' => 'Lax']);
}

function logOut(): void
{
    startSession();
    $_SESSION = [];
    session_destroy();
    foreach (['cuaderno_sesion', 'cuaderno_recordar'] as $cookie) {
        setcookie($cookie, '', ['expires' => 1, 'path' => '/', 'secure' => isHttps(), 'httponly' => true, 'samesite' => 'Lax']);
    }
}

// Usuario de la sesión (releído de acceso.json: si se borra o cambia de rol, se aplica al momento) o 401.
function requireUser(): array
{
    startSession();
    $user = isset($_SESSION['user']) ? findUser($_SESSION['user']) : null;
    if (!$user) sendJson(['error' => 'Inicia sesión'], 401);
    if (method() === 'POST') requirePostFromApp();
    session_write_close(); // libera la sesión para que otras peticiones no esperen
    return $user;
}

// POST hecho por esta web: debe traer la cabecera X-Requested-With, que otra web no puede añadir (protección CSRF).
function requirePostFromApp(): void
{
    if (method() !== 'POST') sendJson(['error' => 'Método no permitido'], 405);
    if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'cuaderno') sendJson(['error' => 'Petición no permitida'], 403);
}

function requireEditor(array $user): void
{
    if (($user['role'] ?? '') !== 'editor') sendJson(['error' => 'Solo lectura'], 403);
}

// Viajes de trips/index.json que existen y que el usuario puede ver (campo opcional "trips" en acceso.json).
function visibleTrips(array $user): array
{
    $index = readJson(dataDir() . '/trips/index.json')['trips'] ?? [];
    return array_values(array_filter($index, fn($t) => tripExists($t['id'] ?? '')
        && (!isset($user['trips']) || in_array($t['id'], $user['trips'], true))));
}

// Carpeta del viaje pedido, si el usuario puede verlo (campo opcional "trips" en acceso.json).
function allowedTripDir(array $user): string
{
    $dir = tripDir();
    if (isset($user['trips']) && !in_array(basename($dir), $user['trips'], true)) {
        sendJson(['error' => 'Sin acceso a este viaje'], 403);
    }
    return $dir;
}

// ---------- Límite de intentos (archivos en privado/intentos)

function attemptsFile(string $key): string
{
    $dir = dataDir() . '/intentos';
    if (!is_dir($dir)) mkdir($dir, 0770, true);
    return "$dir/" . hash('sha256', $key) . '.json';
}

function isLocked(string $key, int $max = MAX_FAILS): bool
{
    $data = readJson(attemptsFile($key)) ?? [];
    return ($data['count'] ?? 0) >= $max && ($data['until'] ?? 0) > time();
}

function countAttempt(string $key, int $seconds = LOCK_SECONDS): void
{
    $data = readJson(attemptsFile($key)) ?? [];
    $expired = ($data['until'] ?? 0) <= time();
    writeJson(attemptsFile($key), ['count' => ($expired ? 0 : $data['count']) + 1, 'until' => time() + $seconds]);
}

function clearAttempts(string $key): void
{
    @unlink(attemptsFile($key));
}

// Registro de seguridad: una línea por suceso en el registro de errores de PHP (en Docker sale por
// `docker logs`; en un hosting, en sus registros). Nunca se escriben contraseñas ni enlaces.
function audit(string $event, string $user = ''): void
{
    $user = substr(preg_replace('/[^\w.@-]/u', '?', $user), 0, 40); // el usuario puede venir del formulario
    error_log("[cuaderno] $event user=$user ip=" . clientIp());
}

function clientIp(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? '';
}
