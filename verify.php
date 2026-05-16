<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

// Pega aqui tu SECRET KEY de reCAPTCHA (la privada).
$recaptchaSecret = '6Lf3mN4sAAAAAKuWthhOQ4kzkq-2aW-1FCa1fFwo';

if (trim($recaptchaSecret) === '') {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Secret key missing']);
    exit;
}

$rawBody = file_get_contents('php://input');
$json = json_decode($rawBody ?: '', true);
$token = '';

if (is_array($json) && isset($json['token'])) {
    $token = (string)$json['token'];
} elseif (isset($_POST['token'])) {
    $token = (string)$_POST['token'];
}

if (trim($token) === '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Missing token']);
    exit;
}

$fields = http_build_query([
    'secret' => $recaptchaSecret,
    'response' => $token,
    'remoteip' => $_SERVER['REMOTE_ADDR'] ?? '',
]);

$ch = curl_init('https://www.google.com/recaptcha/api/siteverify');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, $fields);
curl_setopt($ch, CURLOPT_TIMEOUT, 15);

$response = curl_exec($ch);
$curlError = curl_error($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($response === false || $httpCode !== 200) {
    http_response_code(502);
    echo json_encode([
        'success' => false,
        'error' => 'Google verification request failed',
        'details' => $curlError ?: ('HTTP ' . $httpCode),
    ]);
    exit;
}

$google = json_decode($response, true);
$isValid = is_array($google) && !empty($google['success']);

echo json_encode([
    'success' => $isValid,
    'score' => $google['score'] ?? null,
    'action' => $google['action'] ?? null,
    'error-codes' => $google['error-codes'] ?? [],
]);
