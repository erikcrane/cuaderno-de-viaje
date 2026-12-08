<?php
// Cambios del plan hechos desde la vista del viaje ("Mover a…", ↑ ↓, cómo se llega, cerrar día): el día, el orden,
// el modo de llegada y "pospuesto del Día N" de cada lugar. Van a trip.json, que es el viaje entero; en state.json
// solo queda lo que se ha visitado y los días cerrados. Lo usan plan.php y trip.php (paso único, abajo).
require_once __DIR__ . '/_tripsave.php';

const PLAN_GAP = 600; // historial: una copia como mucho cada 10 minutos (una tanda de ↑ ↓ deja una sola)

// $changes: { idDelLugar: { day?, order?, transportFromPrev?, postponedFrom? } }. Se saltan los lugares que ya no
// existen y los valores que no valen (p. ej. un día que se ha quitado): nunca se rechaza todo por uno.
function applyPlan(array $trip, array $changes): array
{
    $days = count($trip['days']);
    $modes = array_column($trip['transportModes'], 'id');
    $valid = [
        'day' => fn($v) => $v === null || (is_int($v) && $v >= 1 && $v <= $days),
        'order' => fn($v) => $v === null || is_int($v) || is_float($v),
        'transportFromPrev' => fn($v) => $v === null || in_array($v, $modes, true),
        'postponedFrom' => fn($v) => $v === null || is_int($v),
    ];
    foreach ($trip['places'] as &$p) {
        $change = $changes[$p['id'] ?? ''] ?? null;
        if (!is_array($change)) continue;
        foreach ($change as $key => $value) {
            if (isset($valid[$key]) && $valid[$key]($value)) $p[$key] = $value;
        }
        if (($p['postponedFrom'] ?? null) === null) unset($p['postponedFrom']);
    }
    unset($p);
    return $trip;
}

// Paso único: las versiones anteriores guardaban el plan en state.json. Si queda algo, pasa a trip.json (con copia
// en el historial) y en state.json se queda solo "done" de cada lugar.
function migratePlan(string $dir): void
{
    $file = "$dir/state.json";
    $state = readJson($file) ?? [];
    $plan = [];
    foreach ($state['places'] ?? [] as $id => $saved) {
        $fields = is_array($saved) ? array_intersect_key($saved, array_flip(['day', 'order', 'transportFromPrev', 'postponedFrom'])) : [];
        if ($fields) $plan[$id] = $fields;
    }
    if (!$plan && !array_key_exists('accommodation', $state)) return;
    if ($plan) updateTrip($dir, fn(array $trip) => applyPlan($trip, $plan));

    $fp = fopen($file, 'c+');
    flock($fp, LOCK_EX);
    $raw = stream_get_contents($fp);
    file_put_contents("$file.bak", $raw);
    $state = json_decode($raw ?: '{}', true) ?: [];
    $state['places'] = (object) onlyDone($state['places'] ?? []);
    unset($state['accommodation']);
    $state['rev'] = ($state['rev'] ?? 0) + 1; // los dispositivos con el estado antiguo vuelven a leerlo
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
}

// De cada lugar del estado, solo si se ha visitado.
function onlyDone(array $places): array
{
    $result = [];
    foreach ($places as $id => $saved) {
        if (is_array($saved) && isset($saved['done'])) $result[$id] = ['done' => (bool) $saved['done']];
    }
    return $result;
}
