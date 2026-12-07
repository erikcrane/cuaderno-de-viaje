<?php
// GET ?trip=…&file=grand-central.jpg&size=thumb|full → la foto reducida (se crea la primera vez y se guarda
// en fotos/.cache). Si el servidor no tiene GD, se envía la original.
require_once __DIR__ . '/_auth.php';

const SIZES = ['thumb' => 400, 'full' => 1200]; // ancho máximo en píxeles

$folder = allowedTripDir(requireUser()) . '/fotos';
$file = $_GET['file'] ?? '';
if (!is_string($file) || !preg_match('/^[a-z0-9-]+\.(jpe?g|png|webp)$/i', $file) || !is_file("$folder/$file")) {
    http_response_code(404);
    exit;
}

$width = SIZES[$_GET['size'] ?? 'thumb'] ?? SIZES['thumb'];
$source = "$folder/$file";
$cached = "$folder/.cache/$width-" . pathinfo($file, PATHINFO_FILENAME) . '.jpg';

if (!is_file($cached) || filemtime($cached) < filemtime($source)) {
    if (!resize($source, $cached, $width)) $cached = $source;
}

header('Content-Type: ' . mime_content_type($cached));
header('Cache-Control: private, max-age=86400');
readfile($cached);

function resize(string $source, string $target, int $width): bool
{
    if (!function_exists('imagecreatefromstring')) return false;
    $image = @imagecreatefromstring(file_get_contents($source));
    if (!$image) return false;
    if (imagesx($image) > $width) $image = imagescale($image, $width);
    if (!is_dir(dirname($target))) mkdir(dirname($target), 0775, true);
    return imagejpeg($image, $target, 82);
}
