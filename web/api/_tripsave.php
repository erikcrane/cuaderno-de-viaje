<?php
// Guardar el viaje (trip.json) y su historial de versiones (historial/). Lo usan trip.php (editor), history.php
// (restaurar una versión anterior) y _plan.php (cambios desde la vista del viaje).
require_once __DIR__ . '/_lib.php';
require_once __DIR__ . '/_tripcheck.php';

const MAX_TRIP = 2097152;   // 2 MB: tamaño máximo de un trip.json
const HISTORY_KEEP = 100;   // copias que se guardan en historial/ (texto: ~60 KB cada una)
const HISTORY_RE = '/^trip-(\d{8})-(\d{6})-r(\d+)\.json$/';

// Guarda el viaje desde el editor si baseRev coincide con el guardado (si no, 409 + el viaje actual).
function saveTrip(string $dir, $trip, $baseRev): never
{
    if (!is_array($trip) || !is_int($baseRev)) sendJson(['error' => 'Faltan trip o baseRev'], 400);
    $rev = updateTrip($dir, function (array $current) use ($trip, $baseRev) {
        if ($baseRev !== $current['rev']) sendJson(['trip' => $current], 409);
        return $trip;
    });
    sendJson(['rev' => $rev]);
}

// Cambia trip.json con el archivo bloqueado (si llegan dos guardados a la vez, el segundo espera al primero).
// $change recibe el viaje guardado (con su rev) y devuelve el nuevo. Si no es válido responde 422 + errores.
// Antes copia el anterior en historial/trip-AAAAMMDD-HHMMSS-r<rev>.json, salvo si la última copia tiene menos de
// $historyGap segundos. Deja cada día numerado 1, 2, 3… Devuelve el rev nuevo.
function updateTrip(string $dir, callable $change, int $historyGap = 0): int
{
    $fp = fopen("$dir/trip.json", 'c+');
    flock($fp, LOCK_EX);
    $raw = stream_get_contents($fp);
    $current = json_decode($raw ?: '{}', true) ?: [];
    $rev = $current['rev'] ?? 0;
    $trip = $change(['rev' => $rev] + $current);
    unset($trip['photos'], $trip['viewer'], $trip['trips'], $trip['rev']); // lo añade el servidor al leer
    $errors = tripErrors($trip, basename($dir));
    if ($errors) sendJson(['error' => 'El viaje no es válido', 'errors' => $errors], 422);
    renumberDays($trip);
    if ($raw && historyAge($dir) >= $historyGap) keepHistory("$dir/historial", $raw, $rev);
    $trip['rev'] = $rev + 1;
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($trip, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    return $trip['rev'];
}

// Los lugares de cada día, numerados seguidos en su orden (1, 2, 3…); los de Sin asignar, sin número.
function renumberDays(array &$trip): void
{
    $byDay = [];
    foreach ($trip['places'] as $i => $p) {
        if (($p['day'] ?? null) === null) $trip['places'][$i]['order'] = null;
        else $byDay[$p['day']][] = $i;
    }
    foreach ($byDay as $list) {
        $key = fn($i) => is_numeric($trip['places'][$i]['order'] ?? null) ? $trip['places'][$i]['order'] : INF;
        usort($list, fn($a, $b) => $key($a) <=> $key($b) ?: $a <=> $b);
        foreach ($list as $n => $i) $trip['places'][$i]['order'] = $n + 1;
    }
}

// Segundos desde la última copia del historial (muchísimos si no hay ninguna).
function historyAge(string $dir): int
{
    $last = listHistory($dir)[0] ?? null;
    return $last ? time() - strtotime($last['date']) : PHP_INT_MAX;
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
