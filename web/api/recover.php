<?php
// POST { user, trip } → si el usuario existe, envía a mail.recoveryTo un enlace de acceso de un solo uso (30 min).
// La respuesta es siempre la misma, exista o no el usuario, para no revelar qué usuarios hay.
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_mail.php';

const TOKEN_MINUTES = 30;
const MAX_MAILS = 3; // enlaces por usuario y hora, para que nadie pueda llenar el correo

requirePostFromApp();

$body = readBody();
$user = findUser(trim((string) ($body['user'] ?? '')));
$trip = $body['trip'] ?? $_GET['trip'] ?? ''; // $_GET: lo añade la dirección bonita (/nyc-2026/api/…)
$trip = preg_match('/^[a-z0-9-]+$/', (string) $trip) ? $trip : null;
$key = 'recover|' . strtolower($user['user'] ?? '');

if (!$user) audit('recuperacion-usuario-desconocido', (string) ($body['user'] ?? ''));
elseif (isLocked($key, MAX_MAILS)) audit('recuperacion-limite', $user['user']);
else {
    audit('recuperacion-enviada', $user['user']);
    countAttempt($key, 3600);
    $token = bin2hex(random_bytes(32));
    saveToken($token, $user['user'], $trip);
    $config = config();
    // La dirección del enlace sale de siteUrl (acceso.json), nunca de la petición: así nadie puede
    // hacer que el enlace apunte a otra web.
    $link = rtrim($config['siteUrl'], '/') . '/api/magic.php?token=' . $token;
    sendMail($config['mail'], $trip, 'Acceso al cuaderno de viaje',
        "Se ha pedido un acceso para el usuario «{$user['user']}».\n\n"
        . "Entra con este enlace (vale " . TOKEN_MINUTES . " minutos y un solo uso):\n$link\n\n"
        . "Si no lo has pedido tú, ignora este correo: la contraseña no ha cambiado.\n");
}

sendJson(['message' => 'Si el usuario existe, se ha enviado un enlace de acceso al correo del administrador.']);

// Guarda solo el hash del token: si alguien leyera el archivo, no podría usarlo.
function saveToken(string $token, string $user, ?string $trip): void
{
    $file = dataDir() . '/tokens.json';
    $tokens = array_filter(readJson($file) ?? [], fn($t) => $t['expires'] > time());
    $tokens[hash('sha256', $token)] = ['user' => $user, 'trip' => $trip, 'expires' => time() + TOKEN_MINUTES * 60];
    writeJson($file, $tokens);
}
