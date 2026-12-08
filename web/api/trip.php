<?php
// GET: el trip.json del viaje, con la lista de fotos de su carpeta fotos/, quién lo está viendo (usuario y rol)
// y los viajes que ese usuario puede abrir (para el botón "Viajes").
// POST { baseRev, trip } (solo editor): guarda el viaje desde el editor (ver saveTrip).
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_tripcheck.php';

const MAX_TRIP = 2097152;  // 2 MB: tamaño máximo de un trip.json
const HISTORY_KEEP = 20;   // copias que se guardan en historial/

$user = requireUser();
$dir = allowedTripDir($user);
if (method() === 'POST') {
    requireEditor($user);
    saveTrip($dir, readBody(MAX_TRIP));
}
$trip = readJson("$dir/trip.json");
$trip['rev'] ??= 0;
$trip['photos'] = listPhotos("$dir/fotos", array_column($trip['places'], 'id'));
$trip['viewer'] = ['user' => $user['user'], 'role' => $user['role']];
$index = readJson(dataDir() . '/trips/index.json')['trips'] ?? [];
$trip['trips'] = array_values(array_filter($index, fn($t) => !isset($user['trips']) || in_array($t['id'], $user['trips'], true)));
sendJson($trip);

// Guarda el viaje si baseRev coincide con el guardado (si no, 409 + el viaje actual) y es válido (si no, 422 +
// errores). Antes copia el anterior en historial/trip-AAAAMMDD-HHMMSS-r<rev>.json y deja solo las últimas copias.
function saveTrip(string $dir, array $body): never
{
    $trip = $body['trip'] ?? null;
    if (!is_array($trip) || !is_int($body['baseRev'] ?? null)) sendJson(['error' => 'Faltan trip o baseRev'], 400);
    unset($trip['photos'], $trip['viewer'], $trip['trips'], $trip['rev']); // lo añade el servidor al leer
    $errors = tripErrors($trip, basename($dir));
    if ($errors) sendJson(['error' => 'El viaje no es válido', 'errors' => $errors], 422);

    $file = "$dir/trip.json";
    $fp = fopen($file, 'c+');
    flock($fp, LOCK_EX); // si llegan dos guardados a la vez, el segundo espera al primero
    $raw = stream_get_contents($fp);
    $current = json_decode($raw ?: '{}', true) ?: [];
    $rev = $current['rev'] ?? 0;
    if ($body['baseRev'] !== $rev) {
        flock($fp, LOCK_UN);
        sendJson(['trip' => $current + ['rev' => $rev]], 409);
    }
    if ($raw) keepHistory("$dir/historial", $raw, $rev);
    $trip['rev'] = $rev + 1;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($trip, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    sendJson(['rev' => $trip['rev']]);
}

function keepHistory(string $folder, string $raw, int $rev): void
{
    if (!is_dir($folder)) mkdir($folder, 0770, true);
    file_put_contents("$folder/trip-" . date('Ymd-His') . "-r$rev.json", $raw);
    $copies = glob("$folder/trip-*.json");
    sort($copies); // por fecha, porque el nombre empieza por ella
    foreach (array_slice($copies, 0, max(0, count($copies) - HISTORY_KEEP)) as $old) unlink($old);
}

// Agrupa las fotos por lugar: "<id>.jpg" es la principal y "<id>-2.jpg", "<id>-3.jpg"… las extra.
// Se compara con los id reales porque algunos acaban en número (p. ej. "hook-ladder-8").
function listPhotos(string $folder, array $ids): object
{
    $ids = array_flip([...$ids, 'alojamiento']);
    $photos = [];
    foreach (is_dir($folder) ? scandir($folder) : [] as $file) {
        if (!preg_match('/^([a-z0-9-]+)\.(jpe?g|png|webp)$/i', $file, $m)) continue;
        $base = strtolower($m[1]);
        if (isset($ids[$base])) {
            $photos[$base][0] = $file;
        } elseif (preg_match('/^(.+)-(\d+)$/', $base, $n) && isset($ids[$n[1]])) {
            $photos[$n[1]][(int) $n[2]] = $file;
        }
    }
    foreach ($photos as &$list) {
        ksort($list);
        $list = array_values($list);
    }
    return (object) $photos;
}
