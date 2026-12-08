<?php
// Estado del viaje (state.json): qué lugares se han visitado ("done") y qué días se han cerrado. El plan (día, orden,
// modo de llegada) va en trip.json (ver _plan.php).
//   GET  → el estado guardado ({} si aún no hay).
//   POST { baseRev, state } → lo guarda si baseRev coincide con el guardado; si no, 409 + estado actual.
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_plan.php';

$user = requireUser();
$file = allowedTripDir($user) . '/state.json';

if (method() === 'GET') sendJson((object) (readJson($file) ?? []));
if (method() !== 'POST') sendJson(['error' => 'Método no permitido'], 405);
requireEditor($user);

$body = readBody();
if (!is_array($body['state'] ?? null) || !is_int($body['baseRev'] ?? null)) {
    sendJson(['error' => 'Faltan state o baseRev'], 400);
}

// Bloqueo exclusivo: si llegan dos guardados a la vez, el segundo espera al primero.
$fp = fopen($file, 'c+');
flock($fp, LOCK_EX);
$raw = stream_get_contents($fp);
$current = json_decode($raw ?: '{}', true) ?: [];
$rev = $current['rev'] ?? 0;

if ($body['baseRev'] !== $rev) {
    flock($fp, LOCK_UN);
    sendJson(['state' => (object) $current], 409);
}

if ($raw) file_put_contents("$file.bak", $raw); // copia del estado anterior
// Solo se guarda lo que es del estado, aunque un navegador con una versión anterior mande también el plan.
$state = ['places' => (object) onlyDone(is_array($body['state']['places'] ?? null) ? $body['state']['places'] : []),
    'closedDays' => array_values(array_filter((array) ($body['state']['closedDays'] ?? []), 'is_int'))];
$state['rev'] = $rev + 1;
$state['updatedAt'] = gmdate('c');

ftruncate($fp, 0);
rewind($fp);
fwrite($fp, json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
fflush($fp);
flock($fp, LOCK_UN);
fclose($fp);

sendJson(['rev' => $state['rev'], 'updatedAt' => $state['updatedAt']]);
