<?php
// POST { user, password, remember } → inicia sesión. 5 fallos seguidos (usuario + IP) bloquean 15 minutos.
require_once __DIR__ . '/_auth.php';

requirePostFromApp();

$body = readBody();
$name = trim((string) ($body['user'] ?? ''));
$password = (string) ($body['password'] ?? '');
$key = 'login|' . strtolower($name) . '|' . clientIp();

if (isLocked($key)) {
    audit('login-bloqueado', $name);
    sendJson(['error' => 'Demasiados intentos. Espera 15 minutos.'], 429);
}

$user = findUser($name);
// Si el usuario no existe se comprueba igual contra un hash cualquiera: así tarda lo mismo y no delata qué usuarios existen.
$hash = $user['passwordHash'] ?? '$2y$12$NKYxudXLHyZdtFibfI.ogetU270eeYUM4HY7KD5kUzPvjtju/ukMq';
if (!password_verify($password, $hash) || !$user) {
    countAttempt($key);
    audit(isLocked($key) ? 'login-fallido-y-bloqueado' : 'login-fallido', $name);
    sendJson(['error' => 'Usuario o contraseña incorrectos'], 401);
}

clearAttempts($key);
logIn($user['user'], !empty($body['remember']));
audit('login-ok', $user['user']);
sendJson(['user' => $user['user'], 'role' => $user['role']]);
