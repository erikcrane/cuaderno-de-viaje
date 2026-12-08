<?php
// Historial de versiones del viaje (solo editor).
//   GET  → copias guardadas en historial/, de la más reciente a la más antigua.
//   POST { file, baseRev } → vuelve a esa versión. Se guarda como una versión nueva (la actual pasa al historial),
//   así que restaurar también se puede deshacer.
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_tripsave.php';

$user = requireUser();
$dir = allowedTripDir($user);
requireEditor($user);
if (method() === 'GET') sendJson(listHistory($dir));

$body = readBody();
$file = $body['file'] ?? '';
// Solo un nombre del historial (nada de rutas): así no se puede leer otro archivo del servidor.
if (!is_string($file) || !preg_match(HISTORY_RE, $file) || !is_file("$dir/historial/$file")) {
    sendJson(['error' => 'Esa versión no existe'], 404);
}
saveTrip($dir, readJson("$dir/historial/$file"), $body['baseRev'] ?? null);
