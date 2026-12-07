<?php
// Envío de correo por SMTP (STARTTLS en el 587 o SSL en el 465), sin librerías externas.
// Con "devLog": true en mail (acceso.json) no se envía: se escribe en privado/correo-dev.log (para pruebas).

// $mail = sección "mail" de acceso.json; $trip elige la cuenta remitente (mail.accounts.<trip>, o la primera).
function sendMail(array $mail, ?string $trip, string $subject, string $text): bool
{
    $account = $mail['accounts'][$trip] ?? reset($mail['accounts']);
    $to = $mail['recoveryTo'];
    $message = "From: {$account['from']}\r\nTo: $to\r\n"
        . 'Subject: =?UTF-8?B?' . base64_encode($subject) . "?=\r\n"
        . 'Date: ' . date('r') . "\r\nMessage-ID: <" . bin2hex(random_bytes(12)) . '@' . substr(strrchr($account['from'], '@'), 1) . ">\r\n"
        . "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: 8bit\r\n\r\n"
        . preg_replace('/^\./m', '..', str_replace("\n", "\r\n", $text)); // un punto al inicio de línea se duplica (SMTP)

    if (!empty($mail['devLog'])) {
        return (bool) file_put_contents(dataDir() . '/correo-dev.log', "---- " . date('c') . "\r\n$message\r\n", FILE_APPEND);
    }
    try {
        smtp($mail, $account, $to, $message);
        return true;
    } catch (RuntimeException $e) {
        error_log('Correo no enviado: ' . $e->getMessage());
        return false;
    }
}

function smtp(array $mail, array $account, string $to, string $message): void
{
    $ssl = ($mail['smtpSecure'] ?? 'tls') === 'ssl';
    $socket = @stream_socket_client(($ssl ? 'ssl://' : 'tcp://') . "{$mail['smtpHost']}:{$mail['smtpPort']}", $errno, $error, 15);
    if (!$socket) throw new RuntimeException("conexión: $error");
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
    $send(base64_encode($account['smtpUser']), '334');
    $send(base64_encode($account['smtpPass']), '235');
    $send("MAIL FROM:<{$account['from']}>", '250');
    $send("RCPT TO:<$to>", '250');
    $send('DATA', '354');
    $send("$message\r\n.", '250');
    $send('QUIT', '221');
    fclose($socket);
}
