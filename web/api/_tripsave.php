<?php
// Guardar el viaje (trip.json) desde el editor y su historial de versiones (historial/). Lo usan trip.php (guardar)
// y history.php (restaurar una versión anterior).
require_once __DIR__ . '/_lib.php';
require_once __DIR__ . '/_tripcheck.php';

const MAX_TRIP = 2097152;   // 2 MB: tamaño máximo de un trip.json
const HISTORY_KEEP = 100;   // copias que se guardan en historial/ (texto: ~60 KB cada una)
const HISTORY_RE = '/^trip-(\d{8})-(\d{6})-r(\d+)\.json$/';

// Guarda el viaje si baseRev coincide con el guardado (si no, 409 + el viaje actual) y es válido (si no, 422 +
// errores). Antes copia el anterior en historial/trip-AAAAMMDD-HHMMSS-r<rev>.json y deja solo las últimas copias.
function saveTrip(string $dir, $trip, $baseRev): never
{
    if (!is_array($trip) || !is_int($baseRev)) sendJson(['error' => 'Faltan trip o baseRev'], 400);
    unset($trip['photos'], $trip['viewer'], $trip['trips'], $trip['rev']); // lo añade el servidor al leer
    $errors = tripErrors($trip, basename($dir));
    if ($errors) sendJson(['error' => 'El viaje no es válido', 'errors' => $errors], 422);

    $file = "$dir/trip.json";
    $fp = fopen($file, 'c+');
    flock($fp, LOCK_EX); // si llegan dos guardados a la vez, el segundo espera al primero
    $raw = stream_get_contents($fp);
    $current = json_decode($raw ?: '{}', true) ?: [];
    $rev = $current['rev'] ?? 0;
    if ($baseRev !== $rev) {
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

// Copias del historial, de la más reciente a la más antigua: { file, date (ISO 8601), rev }.
function listHistory(string $dir): array
{
    $list = [];
    foreach (glob("$dir/historial/trip-*.json") ?: [] as $path) {
        if (!preg_match(HISTORY_RE, basename($path), $m)) continue;
        // El nombre lleva la hora del servidor: se manda con su desfase para que el navegador la pase a la suya.
        $date = DateTime::createFromFormat('Ymd His', "$m[1] $m[2]")->format(DATE_ATOM);
        $list[] = ['file' => basename($path), 'date' => $date, 'rev' => (int) $m[3]];
    }
    usort($list, fn($a, $b) => strcmp($b['file'], $a['file']));
    return $list;
}
