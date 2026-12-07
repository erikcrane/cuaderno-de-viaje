<?php
// Enlace del correo de recuperación.
//   GET  ?token=… → página con un botón "Entrar" (algunos correos abren los enlaces solos para revisarlos;
//                   si se entrara con el GET, gastarían el enlace de un solo uso).
//   POST token=…  → si es válido, inicia sesión y abre la web.
require_once __DIR__ . '/_auth.php';

$token = (string) ($_POST['token'] ?? $_GET['token'] ?? '');
$file = dataDir() . '/tokens.json';
$tokens = readJson($file) ?? [];
$hash = hash('sha256', $token);
$entry = $tokens[$hash] ?? null;
$valid = $entry && $entry['expires'] >= time() && findUser($entry['user']);

if ($valid && method() === 'POST') {
    unset($tokens[$hash]); // un solo uso
    writeJson($file, $tokens);
    logIn($entry['user'], true);
    audit('enlace-usado', $entry['user']);
    header('Location: ../' . ($entry['trip'] ? '?trip=' . $entry['trip'] : ''));
    exit;
}

if (!$valid) audit('enlace-invalido', $entry['user'] ?? '');
http_response_code($valid ? 200 : 400);
header('Content-Type: text/html; charset=utf-8');
$safeToken = htmlspecialchars($token, ENT_QUOTES);
?>
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Acceso al cuaderno de viaje</title>
  <link rel="stylesheet" href="../css/base.css">
  <link rel="stylesheet" href="../css/login.css">
</head>
<body class="login-page">
  <form class="login-card" method="post">
    <h1>Cuaderno de viaje</h1>
<?php if ($valid): ?>
    <p>Acceso para <strong><?= htmlspecialchars($entry['user']) ?></strong>.</p>
    <input type="hidden" name="token" value="<?= $safeToken ?>">
    <button class="btn primary">Entrar</button>
<?php else: ?>
    <p>El enlace no es válido o ha caducado.</p>
    <a class="btn" href="../login.html">Volver al inicio de sesión</a>
<?php endif ?>
  </form>
</body>
</html>
