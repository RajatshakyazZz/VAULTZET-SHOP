<?php
/**
 * VaultZet Store — Hostinger Persistent Fast Media Storage Endpoint
 *
 * Upload this file + .htaccess to your Hostinger subdomain folder
 * (recommended: media.vaultzet.shop -> public_html/ or domains/media.vaultzet.shop/public_html/).
 *
 * Zero auto-delete: files stay permanently on Hostinger NVMe storage until
 * VaultZet Storefront /api/admin/media explicitly sends action=delete when a
 * product is deleted from Admin Panel.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// Allow direct secret override OR Hostinger environment variable
$CONFIGURED_SECRET = getenv('VAULTZET_MEDIA_SECRET') ?: 'REPLACE_WITH_YOUR_SECRET_TOKEN';
$UPLOAD_ROOT_DIR   = __DIR__ . '/uploads';
$MAX_FILE_BYTES    = 25 * 1024 * 1024; // 25 MB max per file

function jsonResponse(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function getRequestSecret(): string {
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    foreach ($headers as $k => $v) {
        if (strtolower((string)$k) === 'x-media-secret') {
            return trim((string)$v);
        }
        if (strtolower((string)$k) === 'authorization' && stripos((string)$v, 'Bearer ') === 0) {
            return trim(substr((string)$v, 7));
        }
    }
    if (!empty($_SERVER['HTTP_X_MEDIA_SECRET'])) {
        return trim((string)$_SERVER['HTTP_X_MEDIA_SECRET']);
    }
    if (!empty($_SERVER['HTTP_AUTHORIZATION']) && stripos((string)$_SERVER['HTTP_AUTHORIZATION'], 'Bearer ') === 0) {
        return trim(substr((string)$_SERVER['HTTP_AUTHORIZATION'], 7));
    }
    return '';
}

function getBasePublicUrl(): string {
    $proto = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'https';
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO'])) {
        $proto = strtolower(explode(',', (string)$_SERVER['HTTP_X_FORWARDED_PROTO'])[0]);
    }
    $host = $_SERVER['HTTP_HOST'] ?? 'media.vaultzet.shop';
    $scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    return $proto . '://' . $host . ($scriptDir !== '' ? $scriptDir : '');
}

function sanitizeSegment(string $raw, string $fallback = 'media'): string {
    $clean = strtolower(preg_replace('/[^a-zA-Z0-9_-]+/', '-', $raw) ?? '');
    $clean = trim($clean, '-');
    if ($clean === '') {
        return $fallback;
    }
    return substr($clean, 0, 64);
}

// 1. Verify secret token strictly
if ($CONFIGURED_SECRET === 'REPLACE_WITH_YOUR_SECRET_TOKEN' || strlen($CONFIGURED_SECRET) < 16) {
    jsonResponse(500, [
        'ok' => false,
        'error' => 'VAULTZET_MEDIA_SECRET is not configured in vaultzet-media.php yet.',
    ]);
}

$providedSecret = getRequestSecret();
if ($providedSecret === '' || !hash_equals($CONFIGURED_SECRET, $providedSecret)) {
    jsonResponse(401, ['ok' => false, 'error' => 'Unauthorized media request.']);
}

// Ensure root uploads folder exists
if (!is_dir($UPLOAD_ROOT_DIR) && !@mkdir($UPLOAD_ROOT_DIR, 0755, true)) {
    jsonResponse(500, ['ok' => false, 'error' => 'Could not initialize uploads directory on Hostinger.']);
}

$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? '')));
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// 2. Health check (GET ?action=health)
if ($method === 'GET' && ($action === 'health' || $action === '')) {
    $freeBytes = @disk_free_space(__DIR__);
    jsonResponse(200, [
        'ok' => true,
        'status' => 'connected',
        'phpVersion' => PHP_VERSION,
        'uploadsWritable' => is_writable($UPLOAD_ROOT_DIR),
        'freeSpaceMb' => $freeBytes !== false ? round($freeBytes / (1024 * 1024), 1) : null,
        'baseUrl' => getBasePublicUrl(),
    ]);
}

if ($method !== 'POST') {
    jsonResponse(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

// 3. Explicit Product Delete Cleanup (ONLY deletes exact files inside uploads/ when Admin deletes product)
if ($action === 'delete') {
    $rawBody = file_get_contents('php://input');
    $jsonBody = is_string($rawBody) && $rawBody !== '' ? json_decode($rawBody, true) : null;
    $urls = [];
    if (is_array($jsonBody['urls'] ?? null)) {
        $urls = $jsonBody['urls'];
    } elseif (!empty($jsonBody['url'])) {
        $urls = [(string)$jsonBody['url']];
    }

    $realUploadsRoot = realpath($UPLOAD_ROOT_DIR);
    if ($realUploadsRoot === false) {
        jsonResponse(500, ['ok' => false, 'error' => 'Uploads root missing.']);
    }

    $deleted = [];
    $skipped = [];

    foreach ($urls as $itemUrl) {
        $urlStr = trim((string)$itemUrl);
        if ($urlStr === '') continue;

        $pathPart = parse_url($urlStr, PHP_URL_PATH) ?: $urlStr;
        $uploadsPos = strpos($pathPart, '/uploads/');
        if ($uploadsPos === false) {
            $skipped[] = $urlStr;
            continue;
        }
        $relative = ltrim(substr($pathPart, $uploadsPos + strlen('/uploads/')), '/');
        if ($relative === '' || strpos($relative, '..') !== false) {
            $skipped[] = $urlStr;
            continue;
        }

        $candidatePath = $realUploadsRoot . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relative);
        $realTarget = realpath($candidatePath);
        if ($realTarget === false || strpos($realTarget, $realUploadsRoot . DIRECTORY_SEPARATOR) !== 0 || !is_file($realTarget)) {
            $skipped[] = $urlStr;
            continue;
        }

        if (@unlink($realTarget)) {
            $deleted[] = $urlStr;
        } else {
            $skipped[] = $urlStr;
        }
    }

    jsonResponse(200, [
        'ok' => true,
        'deleted' => $deleted,
        'skipped' => $skipped,
    ]);
}

// 4. Image Upload (multipart/form-data field "file")
if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
    jsonResponse(400, ['ok' => false, 'error' => 'Missing uploaded image file.']);
}

$file = $_FILES['file'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    jsonResponse(400, ['ok' => false, 'error' => 'Upload error code: ' . (int)($file['error'] ?? -1)]);
}

$sizeBytes = (int)($file['size'] ?? 0);
if ($sizeBytes <= 0 || $sizeBytes > $MAX_FILE_BYTES) {
    jsonResponse(400, ['ok' => false, 'error' => 'Image must be between 1 byte and 25 MB.']);
}

$tmpPath = (string)($file['tmp_name'] ?? '');
if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
    jsonResponse(400, ['ok' => false, 'error' => 'Invalid temporary upload file.']);
}

// Strict MIME & binary image check
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = strtolower((string)$finfo->file($tmpPath));

$allowedMimeToExt = [
    'image/jpeg' => 'jpg',
    'image/jpg'  => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
    'image/avif' => 'avif',
];

if (!isset($allowedMimeToExt[$mime])) {
    jsonResponse(415, ['ok' => false, 'error' => 'Unsupported image format: ' . $mime]);
}

if ($mime !== 'image/avif' && @getimagesize($tmpPath) === false) {
    jsonResponse(415, ['ok' => false, 'error' => 'Uploaded file failed binary image validation.']);
}

$folder = sanitizeSegment((string)($_POST['folder'] ?? 'products'), 'products');
$nameHint = sanitizeSegment(
    pathinfo((string)($_POST['nameHint'] ?? $file['name'] ?? 'bundle'), PATHINFO_FILENAME),
    'bundle'
);

$yearMonth = gmdate('Y') . '/' . gmdate('m');
$targetDir = $UPLOAD_ROOT_DIR . '/' . $folder . '/' . $yearMonth;
if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true)) {
    jsonResponse(500, ['ok' => false, 'error' => 'Failed to create upload folder on Hostinger.']);
}

$ext = $allowedMimeToExt[$mime];
$uniqueSuffix = gmdate('YmdHis') . '-' . bin2hex(random_bytes(4));
$finalFileName = $nameHint . '-' . $uniqueSuffix . '.' . $ext;
$targetPath = $targetDir . '/' . $finalFileName;

if (!@move_uploaded_file($tmpPath, $targetPath)) {
    jsonResponse(500, ['ok' => false, 'error' => 'Failed to save image on Hostinger NVMe storage.']);
}

@chmod($targetPath, 0644);

$relativePath = 'uploads/' . $folder . '/' . $yearMonth . '/' . $finalFileName;
$publicUrl = getBasePublicUrl() . '/' . $relativePath;

jsonResponse(200, [
    'ok' => true,
    'url' => $publicUrl,
    'path' => $relativePath,
    'size' => $sizeBytes,
    'mime' => $mime,
    'filename' => $finalFileName,
]);
