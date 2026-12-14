<?php
// Envío de correo por SMTP (p. ej. Brevo; SSL en el 465 o STARTTLS en el 587), sin librerías externas.
// La cuenta SMTP NO está en acceso.json: se lee de un archivo con formato .env (plantilla: correo.env.ejemplo),
// el primero que exista: el secreto de Docker /run/secrets/cuaderno_env o privado/correo.env (local o hosting).
// Con "devLog": true en mail (acceso.json) no se envía: se escribe en privado/correo-dev.log (para pruebas).

const SMTP_FILES = ['/run/secrets/cuaderno_env', '%s/correo.env'];

// $mail = sección "mail" de acceso.json; $trip elige el remitente (mail.from.<trip>, o el primero).
function sendMail(array $mail, ?string $trip, string $subject, string $text): bool
{
    $from = $mail['from'][$trip] ?? reset($mail['from']);
    $to = $mail['recoveryTo'];
    $name = '=?UTF-8?B?' . base64_encode(config()['siteName'] ?? 'Cuaderno de viaje') . '?=';
    $message = "From: $name <$from>\r\nTo: $to\r\n"
        . 'Subject: =?UTF-8?B?' . base64_encode($subject) . "?=\r\n"
        . 'Date: ' . date('r') . "\r\nMessage-ID: <" . bin2hex(random_bytes(12)) . '@' . substr(strrchr($from, '@'), 1) . ">\r\n"
        . "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: 8bit\r\n\r\n"
        . preg_replace('/^\./m', '..', str_replace("\n", "\r\n", $text)); // un punto al inicio de línea se duplica (SMTP)

    if (!empty($mail['devLog'])) {
        return (bool) file_put_contents(dataDir() . '/correo-dev.log', "---- " . date('c') . "\r\n$message\r\n", FILE_APPEND);
    }
    try {
        smtp(smtpConfig(), $from, $to, $message);
        return true;
    } catch (RuntimeException $e) {
        error_log('Correo no enviado: ' . $e->getMessage());
        return false;
    }
}

// Lee SERVIDOR_SMTP, PUERTO_SMTP, SEGURIDAD (ssl | tls), USUARIO_SMTP y CONTRASENA_SMTP (líneas CLAVE=valor).
function smtpConfig(): array
{
    foreach (SMTP_FILES as $pattern) {
        $file = sprintf($pattern, dataDir());
        if (!is_readable($file)) continue;
        $config = [];
        foreach (file($file, FILE_IGNORE_NEW_LINES) as $line) {
            if (preg_match('/^\s*([A-Z_]+)\s*=(.*)$/', $line, $m)) $config[$m[1]] = trim($m[2]);
        }
        return $config + ['SERVIDOR_SMTP' => 'smtp-relay.brevo.com', 'PUERTO_SMTP' => '465', 'SEGURIDAD' => 'ssl'];
    }
    throw new RuntimeException('falta la configuracion SMTP (secreto cuaderno_env o privado/correo.env)');
}

function smtp(array $smtp, string $from, string $to, string $message): void
{
    $ssl = $smtp['SEGURIDAD'] === 'ssl';
    $socket = @stream_socket_client(($ssl ? 'ssl://' : 'tcp://') . "{$smtp['SERVIDOR_SMTP']}:{$smtp['PUERTO_SMTP']}", $errno, $error, 15);
    if (!$socket) throw new RuntimeException("no se pudo conectar: $error");
    stream_set_timeout($socket, 15);

    $expect = function (string $code) use ($socket): void {
        do {
            $line = fgets($socket, 515);
        } while ($line !== false && ($line[3] ?? ' ') === '-'); // respuestas de varias líneas: "250-…" … "250 …"
        if ($line === false || !str_starts_with($line, $code)) throw new RuntimeException('SMTP: ' . trim((string) $line));
    };
    $send = function (string $command, string $code) use ($socket, $expect): void {
        fwrite($socket, "$command\r\n");
        $expect($code);
    };

    $expect('220');
    $send('EHLO localhost', '250');
    if (!$ssl) {
        $send('STARTTLS', '220');
        if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new RuntimeException('TLS');
        $send('EHLO localhost', '250');
    }
    $send('AUTH LOGIN', '334');
    $send(base64_encode($smtp['USUARIO_SMTP'] ?? ''), '334');
    $send(base64_encode($smtp['CONTRASENA_SMTP'] ?? ''), '235');
    $send("MAIL FROM:<$from>", '250');
    $send("RCPT TO:<$to>", '250');
    $send('DATA', '354');
    $send("$message\r\n.", '250');
    $send('QUIT', '221');
    fclose($socket);
}
