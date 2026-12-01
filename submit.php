<?php
// Receives the Join form and the Quote form.
// 1) emails the full details to info@lusibaneprojects.co.za  2) saves a copy for the admin page (later).
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const TO      = 'info@lusibaneprojects.co.za';
const FROM    = 'no-reply@lusibaneprojects.co.za';   // must be a mailbox/domain on your Webway account
const SITE    = 'Lusibane Projects (Pty) Ltd';
const STORE   = __DIR__ . '/submissions';

function out(int $code, array $a): void { http_response_code($code); echo json_encode($a); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'POST only']);

$raw = file_get_contents('php://input', false, null, 0, 20000);
$in = json_decode((string)$raw, true);
if (!is_array($in)) $in = $_POST;
if (!is_array($in) || !$in) out(400, ['ok' => false, 'error' => 'Empty form']);

// spam trap: bots fill the hidden field
if (trim((string)($in['_gotcha'] ?? '')) !== '') out(200, ['ok' => true, 'reference' => 'OK']);

$clean = static function ($v, int $max = 1000): string {
    $v = trim((string)$v);
    $v = preg_replace('/[^\P{C}\n]+/u', '', $v) ?? '';   // strip control characters
    return mb_substr($v, 0, $max);
};
$type = ($in['form_type'] ?? '') === 'Joining form' ? 'Joining form' : 'Quote request';

$f = [
    'name'         => $clean($in['name'] ?? '', 100),
    'phone'        => $clean($in['phone'] ?? '', 25),
    'email'        => $clean($in['email'] ?? '', 254),
    'area'         => $clean($in['area'] ?? '', 120),
];
if ($type === 'Joining form') {
    $f += [
        'address'      => $clean($in['address'] ?? '', 200),
        'plan'         => $clean($in['plan'] ?? '', 100),
        'contact_pref' => $clean($in['contact_pref'] ?? '', 30),
        'best_time'    => $clean($in['best_time'] ?? '', 60),
        'details'      => $clean($in['details'] ?? '', 1000),
        'popia_consent'=> ($in['popia_consent'] ?? '') === 'Yes' ? 'Yes' : 'No',
    ];
} else {
    $f += ['service' => $clean($in['service'] ?? '', 200), 'details' => $clean($in['details'] ?? '', 1000)];
}

// server-side validation (never trust the browser)
$err = [];
if (mb_strlen($f['name']) < 2) $err[] = 'name';
if (!preg_match('/^\+?\d{9,15}$/', preg_replace('/[\s()\-]/', '', $f['phone']))) $err[] = 'phone';
if (mb_strlen($f['area']) < 2) $err[] = 'area';
if ($f['email'] !== '' && !filter_var($f['email'], FILTER_VALIDATE_EMAIL)) $err[] = 'email';
if ($type === 'Joining form' && $f['popia_consent'] !== 'Yes') $err[] = 'consent';
if ($err) out(422, ['ok' => false, 'error' => 'Please check: ' . implode(', ', $err)]);

// simple rate limit: 6 submissions per IP per hour
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
if (!is_dir(STORE)) @mkdir(STORE, 0750, true);
$rl = STORE . '/.rl-' . md5($ip);
$hits = array_filter(is_file($rl) ? (array)json_decode((string)@file_get_contents($rl), true) : [], fn($t) => $t > time() - 3600);
if (count($hits) >= 6) out(429, ['ok' => false, 'error' => 'Too many submissions, please try again later']);
$hits[] = time(); @file_put_contents($rl, json_encode(array_values($hits)), LOCK_EX);

// reference number
$ref = $clean($in['reference'] ?? '', 30);
if (!preg_match('/^(JOIN|QUOTE)-\d{8}-[A-Z0-9]{4}$/', $ref)) {
    $ref = ($type === 'Joining form' ? 'JOIN-' : 'QUOTE-') . date('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 4));
}
$when = (new DateTime('now', new DateTimeZone('Africa/Johannesburg')))->format('Y-m-d H:i:s');

$record = ['reference' => $ref, 'type' => $type, 'status' => 'New', 'received' => $when, 'ip' => $ip,
           'fields' => $f];

// ---- 1. save for the admin page (later) ----
$saved = false;
$file = STORE . '/submissions.jsonl';
$saved = (bool)@file_put_contents($file, json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);

// ---- 2. email the admin, full details ----
$labels = ['name' => 'Full name', 'phone' => 'Phone / WhatsApp', 'email' => 'Email', 'area' => 'Area or street',
           'address' => 'Address / directions', 'plan' => 'Plan', 'service' => 'Service required',
           'contact_pref' => 'Preferred contact', 'best_time' => 'Best time to reach', 'details' => 'Details / notes',
           'popia_consent' => 'POPIA consent'];
$lines = ["$type received on $when", "Reference: $ref", str_repeat('-', 40)];
foreach ($f as $k => $v) $lines[] = ($labels[$k] ?? $k) . ': ' . ($v === '' ? '-' : $v);
$lines[] = str_repeat('-', 40);
$lines[] = 'Reply to this email to reach the person' . ($f['email'] === '' ? ' (they gave no email, so phone or WhatsApp them).' : '.');
if ($f['phone'] !== '') $lines[] = 'WhatsApp: https://wa.me/' . preg_replace('/\D/', '', (preg_match('/^0/', $f['phone']) ? '27' . substr(preg_replace('/\D/', '', $f['phone']), 1) : $f['phone']));
$subject = ($type === 'Joining form' ? 'New joining form ' : 'New quote request ') . $ref . ': ' . $f['name'] . ($f['plan'] ?? '' ? ' (' . $f['plan'] . ')' : '');
$subject = '=?UTF-8?B?' . base64_encode(preg_replace('/[\r\n]+/', ' ', $subject)) . '?=';
$headers = ['From: ' . SITE . ' <' . FROM . '>', 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'X-Mailer: PHP'];
if ($f['email'] !== '') $headers[] = 'Reply-To: ' . $f['email'];
$mailed = @mail(TO, $subject, implode("\r\n", $lines), implode("\r\n", $headers), '-f' . FROM);

if (!$saved && !$mailed) out(500, ['ok' => false, 'error' => 'We could not send your form']);
out(200, ['ok' => true, 'reference' => $ref]);
