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

$ALLOWED_ORIGINS = [
    'https://adminp.vaultzet.shop',
    'https://www.vaultzet.shop',
    'https://vaultzet.shop',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
];
$origin = trim((string)($_SERVER['HTTP_ORIGIN'] ?? ''));
if ($origin !== '' && in_array($origin, $ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Media-Secret');

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// Allow direct secret override OR Hostinger environment variable
$CONFIGURED_SECRET = getenv('VAULTZET_MEDIA_SECRET') ?: 'REPLACE_WITH_YOUR_SECRET_TOKEN';
$UPLOAD_ROOT_DIR   = __DIR__ . '/uploads';
$MAX_IMAGE_BYTES   = 25 * 1024 * 1024; // 25 MB max per image
$MAX_VIDEO_BYTES   = 50 * 1024 * 1024; // 50 MB max per preview video or GIF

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

function isAuthorizedUploadToken(string $secret): bool {
    $token = trim((string)($_POST['upload_token'] ?? ''));
    $expRaw = trim((string)($_POST['upload_exp'] ?? ''));
    if ($token === '' || $expRaw === '' || !ctype_digit($expRaw)) {
        return false;
    }
    $exp = (int)$expRaw;
    if ($exp < time() || $exp > time() + 1800) {
        return false;
    }
    $folder = sanitizeSegment((string)($_POST['folder'] ?? 'products'), 'products');
    $kind = strtolower(trim((string)($_POST['kind'] ?? 'image'))) === 'video' ? 'video' : 'image';
    $expected = hash_hmac('sha256', $exp . '|' . $folder . '|' . $kind, $secret);
    return hash_equals($expected, $token);
}

function looksLikeVideoBinary(string $tmpPath, string $ext): bool {
    $fh = @fopen($tmpPath, 'rb');
    if (!$fh) return false;
    $head = fread($fh, 32);
    fclose($fh);
    if (!is_string($head) || strlen($head) < 8) return false;

    // MP4 / MOV / M4V ISO Base Media box ('ftyp' at offset 4) or QuickTime atoms
    if (substr($head, 4, 4) === 'ftyp' || substr($head, 4, 4) === 'moov' || substr($head, 4, 4) === 'wide') {
        return in_array($ext, ['mp4', 'mov', 'm4v'], true);
    }
    // WebM / EBML magic header (1A 45 DF A3)
    if (substr($head, 0, 4) === "\x1A\x45\xDF\xA3") {
        return $ext === 'webm';
    }
    // Ogg container magic ('OggS')
    if (substr($head, 0, 4) === 'OggS') {
        return in_array($ext, ['ogv', 'ogg'], true);
    }
    return false;
}

// 1. Verify secret token strictly (server header OR short-lived signed upload token on POST)
if ($CONFIGURED_SECRET === '' || strpos($CONFIGURED_SECRET, 'REPLACE_WITH_') === 0 || strlen($CONFIGURED_SECRET) < 16) {
    jsonResponse(500, [
        'ok' => false,
        'error' => 'VAULTZET_MEDIA_SECRET is not configured in vaultzet-media.php yet.',
    ]);
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = strtolower(trim((string)($_GET['action'] ?? $_POST['action'] ?? '')));

$providedSecret = getRequestSecret();
$hasValidSecretHeader = $providedSecret !== '' && hash_equals($CONFIGURED_SECRET, $providedSecret);
$hasValidSignedToken = $method === 'POST' && $action !== 'delete' && isAuthorizedUploadToken($CONFIGURED_SECRET);

if (!$hasValidSecretHeader && !$hasValidSignedToken) {
    jsonResponse(401, ['ok' => false, 'error' => 'Unauthorized media request.']);
}

// Ensure root uploads folder exists
if (!is_dir($UPLOAD_ROOT_DIR) && !@mkdir($UPLOAD_ROOT_DIR, 0755, true)) {
    jsonResponse(500, ['ok' => false, 'error' => 'Could not initialize uploads directory on Hostinger.']);
}

// 2. Health check (GET ?action=health)
if ($method === 'GET' && ($action === 'health' || $action === '')) {
    $freeBytes = @disk_free_space(__DIR__);
    jsonResponse(200, [
        'ok' => true,
        'status' => 'connected',
        'phpVersion' => PHP_VERSION,
        'uploadsWritable' => is_writable($UPLOAD_ROOT_DIR),
        'freeSpaceMb' => $freeBytes !== false ? round($freeBytes / (1024 * 1024), 1) : null,
        'maxImageMb' => 25,
        'maxVideoMb' => 50,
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

// 4. Media Upload (multipart/form-data field "file", kind=image|video)
if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
    jsonResponse(400, ['ok' => false, 'error' => 'Missing uploaded media file (or file exceeds PHP post_max_size/upload_max_filesize).']);
}

$kind = strtolower(trim((string)($_POST['kind'] ?? 'image'))) === 'video' ? 'video' : 'image';
$file = $_FILES['file'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    $errCode = (int)($file['error'] ?? -1);
    if ($errCode === UPLOAD_ERR_INI_SIZE || $errCode === UPLOAD_ERR_FORM_SIZE) {
        jsonResponse(413, ['ok' => false, 'error' => 'File exceeds Hostinger PHP upload limit. Ensure .user.ini sets upload_max_filesize=64M and post_max_size=64M.']);
    }
    jsonResponse(400, ['ok' => false, 'error' => 'Upload error code: ' . $errCode]);
}

$maxAllowedBytes = $kind === 'video' ? $MAX_VIDEO_BYTES : $MAX_IMAGE_BYTES;
$maxAllowedMb = $kind === 'video' ? 50 : 25;
$sizeBytes = (int)($file['size'] ?? 0);
if ($sizeBytes <= 0 || $sizeBytes > $maxAllowedBytes) {
    jsonResponse(400, ['ok' => false, 'error' => ($kind === 'video' ? 'Video/GIF' : 'Image') . ' must be between 1 byte and ' . $maxAllowedMb . ' MB.']);
}

$tmpPath = (string)($file['tmp_name'] ?? '');
if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
    jsonResponse(400, ['ok' => false, 'error' => 'Invalid temporary upload file.']);
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = strtolower((string)$finfo->file($tmpPath));
$origExt = strtolower(pathinfo((string)($file['name'] ?? ''), PATHINFO_EXTENSION));

if ($kind === 'video') {
    $allowedVideoMimeToExt = [
        'video/mp4'       => 'mp4',
        'video/webm'      => 'webm',
        'video/quicktime' => 'mov',
        'video/x-m4v'     => 'm4v',
        'video/ogg'       => 'ogv',
        'application/ogg' => 'ogv',
        'image/gif'       => 'gif',
    ];

    if (isset($allowedVideoMimeToExt[$mime])) {
        $ext = $allowedVideoMimeToExt[$mime];
        if ($mime === 'image/gif' && @getimagesize($tmpPath) === false) {
            jsonResponse(415, ['ok' => false, 'error' => 'Uploaded GIF failed binary validation.']);
        }
    } elseif ($mime === 'application/octet-stream' && looksLikeVideoBinary($tmpPath, $origExt)) {
        $ext = $origExt === 'ogg' ? 'ogv' : $origExt;
    } else {
        jsonResponse(415, ['ok' => false, 'error' => 'Only Video (MP4, WebM, MOV, M4V, OGV) or GIF files are allowed. Detected: ' . $mime]);
    }
} else {
    $allowedImageMimeToExt = [
        'image/jpeg' => 'jpg',
        'image/jpg'  => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
        'image/gif'  => 'gif',
        'image/avif' => 'avif',
    ];

    if (!isset($allowedImageMimeToExt[$mime])) {
        jsonResponse(415, ['ok' => false, 'error' => 'Unsupported image format: ' . $mime]);
    }

    if ($mime !== 'image/avif' && @getimagesize($tmpPath) === false) {
        jsonResponse(415, ['ok' => false, 'error' => 'Uploaded file failed binary image validation.']);
    }
    $ext = $allowedImageMimeToExt[$mime];
}

$defaultFolder = $kind === 'video' ? 'product-videos' : 'products';
$folder = sanitizeSegment((string)($_POST['folder'] ?? $defaultFolder), $defaultFolder);
$nameHint = sanitizeSegment(
    pathinfo((string)($_POST['nameHint'] ?? $file['name'] ?? 'bundle'), PATHINFO_FILENAME),
    'bundle'
);

$yearMonth = gmdate('Y') . '/' . gmdate('m');
$targetDir = $UPLOAD_ROOT_DIR . '/' . $folder . '/' . $yearMonth;
if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true)) {
    jsonResponse(500, ['ok' => false, 'error' => 'Failed to create upload folder on Hostinger.']);
}

$uniqueSuffix = gmdate('YmdHis') . '-' . bin2hex(random_bytes(4));
$finalFileName = $nameHint . '-' . $uniqueSuffix . '.' . $ext;
$targetPath = $targetDir . '/' . $finalFileName;

if (!@move_uploaded_file($tmpPath, $targetPath)) {
    jsonResponse(500, ['ok' => false, 'error' => 'Failed to save file on Hostinger NVMe storage.']);
}

@chmod($targetPath, 0644);

$relativePath = 'uploads/' . $folder . '/' . $yearMonth . '/' . $finalFileName;
$publicUrl = getBasePublicUrl() . '/' . $relativePath;

jsonResponse(200, [
    'ok' => true,
    'kind' => $kind,
    'url' => $publicUrl,
    'path' => $relativePath,
    'size' => $sizeBytes,
    'mime' => $mime,
    'filename' => $finalFileName,
]);
