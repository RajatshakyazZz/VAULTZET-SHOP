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
$STORE_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB total store quota (5,368,709,120 bytes)
$MAX_IMAGE_BYTES   = 10 * 1024 * 1024;       // 10 MB max per image
$MAX_VIDEO_BYTES   = 100 * 1024 * 1024;      // 100 MB max per preview video or GIF

function getStoreStorageStats(string $uploadRootDir, int $quotaBytes): array {
    $usedBytes = 0;
    $imageBytes = 0;
    $imageCount = 0;
    $videoBytes = 0;
    $videoCount = 0;
    $fileCount = 0;

    $imageExts = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'svg', 'bmp'];
    $videoExts = ['mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg', 'gif'];

    if (is_dir($uploadRootDir)) {
        $realRoot = realpath($uploadRootDir);
        if ($realRoot !== false) {
            $iterator = new RecursiveIteratorIterator(
                new RecursiveDirectoryIterator($realRoot, FilesystemIterator::SKIP_DOTS)
            );
            foreach ($iterator as $fileInfo) {
                if (!$fileInfo->isFile()) continue;
                $pathName = str_replace('\\', '/', $fileInfo->getPathname());
                // Skip temporary chunk directory
                if (strpos($pathName, '/.chunks/') !== false || basename(dirname($pathName)) === '.chunks') {
                    continue;
                }
                $size = (int)$fileInfo->getSize();
                $ext = strtolower(pathinfo($pathName, PATHINFO_EXTENSION));
                $usedBytes += $size;
                $fileCount += 1;
                if (in_array($ext, $videoExts, true)) {
                    $videoBytes += $size;
                    $videoCount += 1;
                } else {
                    $imageBytes += $size;
                    $imageCount += 1;
                }
            }
        }
    }

    $remainingBytes = max(0, $quotaBytes - $usedBytes);
    $usedPercent = $quotaBytes > 0 ? round(($usedBytes / $quotaBytes) * 100, 2) : 0;

    return [
        'usedBytes' => $usedBytes,
        'quotaBytes' => $quotaBytes,
        'remainingBytes' => $remainingBytes,
        'usedPercent' => $usedPercent,
        'imageBytes' => $imageBytes,
        'imageCount' => $imageCount,
        'videoBytes' => $videoBytes,
        'videoCount' => $videoCount,
        'fileCount' => $fileCount,
        'limitReached' => $usedBytes >= $quotaBytes,
    ];
}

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
    $stats = getStoreStorageStats($UPLOAD_ROOT_DIR, $STORE_QUOTA_BYTES);
    jsonResponse(200, array_merge([
        'ok' => true,
        'status' => 'connected',
        'phpVersion' => PHP_VERSION,
        'uploadsWritable' => is_writable($UPLOAD_ROOT_DIR),
        'freeSpaceMb' => $freeBytes !== false ? round($freeBytes / (1024 * 1024), 1) : null,
        'maxImageMb' => 10,
        'maxVideoMb' => 100,
        'baseUrl' => getBasePublicUrl(),
    ], $stats));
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

function cleanupDirRecursive(string $dir): void {
    if (!is_dir($dir)) return;
    $items = @scandir($dir);
    if (!is_array($items)) return;
    foreach ($items as $item) {
        if ($item === '.' || $item === '..') continue;
        $p = $dir . '/' . $item;
        if (is_dir($p)) {
            cleanupDirRecursive($p);
        } else {
            @unlink($p);
        }
    }
    @rmdir($dir);
}

function purgeExpiredChunks(string $chunksRoot): void {
    if (!is_dir($chunksRoot)) return;
    $dirs = @scandir($chunksRoot);
    if (!is_array($dirs)) return;
    $cutoff = time() - 7200; // 2 hours
    foreach ($dirs as $d) {
        if ($d === '.' || $d === '..') continue;
        $full = $chunksRoot . '/' . $d;
        if (is_dir($full)) {
            $mtime = @filemtime($full);
            if ($mtime !== false && $mtime < $cutoff) {
                cleanupDirRecursive($full);
            }
        }
    }
}

function validateAndPersistMediaFile(
    string $sourcePath,
    string $origName,
    string $kind,
    string $folderRaw,
    string $nameHintRaw,
    int $sizeBytes,
    bool $isUploadedViaPhp,
    string $uploadRootDir,
    int $maxImageBytes,
    int $maxVideoBytes,
    ?string $cleanupDirOnExit = null
): void {
    $fail = function (int $status, string $error) use ($cleanupDirOnExit): void {
        if ($cleanupDirOnExit !== null) {
            cleanupDirRecursive($cleanupDirOnExit);
        }
        jsonResponse($status, ['ok' => false, 'error' => $error]);
    };

    $maxAllowedBytes = $kind === 'video' ? $maxVideoBytes : $maxImageBytes;
    $maxAllowedMb = $kind === 'video' ? 100 : 10;
    if ($sizeBytes <= 0 || $sizeBytes > $maxAllowedBytes) {
        $fail(413, ($kind === 'video' ? 'Video/GIF' : 'Image') . ' must be between 1 byte and ' . $maxAllowedMb . ' MB.');
    }

    global $STORE_QUOTA_BYTES;
    $stats = getStoreStorageStats($uploadRootDir, $STORE_QUOTA_BYTES);
    if (($stats['usedBytes'] + $sizeBytes) > $STORE_QUOTA_BYTES) {
        $fail(507, 'Store storage quota exceeded (5 GB max). Delete unused files before uploading.');
    }

    if ($sourcePath === '' || !is_file($sourcePath)) {
        $fail(400, 'Invalid temporary upload file.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = strtolower((string)$finfo->file($sourcePath));
    $origExt = strtolower(pathinfo($origName, PATHINFO_EXTENSION));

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
            if ($mime === 'image/gif' && @getimagesize($sourcePath) === false) {
                $fail(415, 'Uploaded GIF failed binary validation.');
            }
        } elseif ($mime === 'application/octet-stream' && looksLikeVideoBinary($sourcePath, $origExt)) {
            $ext = $origExt === 'ogg' ? 'ogv' : $origExt;
        } else {
            $fail(415, 'Only Video (MP4, WebM, MOV, M4V, OGV) or GIF files are allowed. Detected: ' . $mime);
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
            $fail(415, 'Unsupported image format: ' . $mime);
        }

        if ($mime !== 'image/avif' && @getimagesize($sourcePath) === false) {
            $fail(415, 'Uploaded file failed binary image validation.');
        }
        $ext = $allowedImageMimeToExt[$mime];
    }

    $defaultFolder = $kind === 'video' ? 'product-videos' : 'products';
    $folder = sanitizeSegment($folderRaw !== '' ? $folderRaw : $defaultFolder, $defaultFolder);
    $nameHint = sanitizeSegment(
        pathinfo($nameHintRaw !== '' ? $nameHintRaw : $origName, PATHINFO_FILENAME),
        'bundle'
    );

    $yearMonth = gmdate('Y') . '/' . gmdate('m');
    $targetDir = $uploadRootDir . '/' . $folder . '/' . $yearMonth;
    if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true)) {
        $fail(500, 'Failed to create upload folder on Hostinger.');
    }

    $uniqueSuffix = gmdate('YmdHis') . '-' . bin2hex(random_bytes(4));
    $finalFileName = $nameHint . '-' . $uniqueSuffix . '.' . $ext;
    $targetPath = $targetDir . '/' . $finalFileName;

    $moved = $isUploadedViaPhp
        ? @move_uploaded_file($sourcePath, $targetPath)
        : @rename($sourcePath, $targetPath);

    if (!$moved) {
        $fail(500, 'Failed to save file on Hostinger NVMe storage.');
    }

    @chmod($targetPath, 0644);
    if ($cleanupDirOnExit !== null) {
        cleanupDirRecursive($cleanupDirOnExit);
    }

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
}

$chunksRootDir = $UPLOAD_ROOT_DIR . '/.chunks';

// 4A. Fast Parallel Chunk Upload (?action=chunk-upload)
if ($action === 'chunk-upload') {
    $kind = strtolower(trim((string)($_POST['kind'] ?? 'video'))) === 'video' ? 'video' : 'image';
    $maxAllowedBytes = $kind === 'video' ? $MAX_VIDEO_BYTES : $MAX_IMAGE_BYTES;

    $uploadId = strtolower(trim((string)($_POST['uploadId'] ?? '')));
    if (!preg_match('/^[a-f0-9]{16,40}$/', $uploadId)) {
        jsonResponse(400, ['ok' => false, 'error' => 'Invalid chunk upload ID.']);
    }

    $chunkIndex = (int)($_POST['chunkIndex'] ?? -1);
    $totalChunks = (int)($_POST['totalChunks'] ?? 0);
    $totalSize = (int)($_POST['totalSize'] ?? 0);

    if ($totalChunks < 1 || $totalChunks > 128 || $chunkIndex < 0 || $chunkIndex >= $totalChunks) {
        jsonResponse(400, ['ok' => false, 'error' => 'Invalid chunk index or chunk count.']);
    }
    if ($totalSize <= 0 || $totalSize > $maxAllowedBytes) {
        jsonResponse(413, [
            'ok' => false,
            'error' => ($kind === 'video' ? 'Video/GIF exceeds 100 MB' : 'Image exceeds 10 MB') . ' maximum allowed upload limit.',
        ]);
    }
    if ($chunkIndex === 0) {
        $stats = getStoreStorageStats($UPLOAD_ROOT_DIR, $STORE_QUOTA_BYTES);
        if (($stats['usedBytes'] + $totalSize) > $STORE_QUOTA_BYTES) {
            jsonResponse(507, [
                'ok' => false,
                'error' => 'Store storage quota exceeded (5 GB max). Delete unused media to free space.',
            ]);
        }
    }
    if (empty($_FILES['chunk']) || !is_array($_FILES['chunk'])) {
        jsonResponse(400, ['ok' => false, 'error' => 'Missing chunk binary payload.']);
    }
    $chunkFile = $_FILES['chunk'];
    if (($chunkFile['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonResponse(400, ['ok' => false, 'error' => 'Chunk upload error code: ' . (int)($chunkFile['error'] ?? -1)]);
    }
    $chunkSize = (int)($chunkFile['size'] ?? 0);
    if ($chunkSize <= 0 || $chunkSize > 8 * 1024 * 1024) {
        jsonResponse(413, ['ok' => false, 'error' => 'Individual chunk exceeds 8 MB bound.']);
    }

    if (!is_dir($chunksRootDir)) {
        @mkdir($chunksRootDir, 0755, true);
    }
    if (mt_rand(1, 20) === 1) {
        purgeExpiredChunks($chunksRootDir);
    }

    $jobDir = $chunksRootDir . '/' . $uploadId;
    if (!is_dir($jobDir) && !@mkdir($jobDir, 0755, true)) {
        jsonResponse(500, ['ok' => false, 'error' => 'Failed to create temporary chunk directory.']);
    }

    $partPath = $jobDir . '/part_' . str_pad((string)$chunkIndex, 4, '0', STR_PAD_LEFT);
    $tmpChunk = (string)($chunkFile['tmp_name'] ?? '');
    if (!is_uploaded_file($tmpChunk) || !@move_uploaded_file($tmpChunk, $partPath)) {
        jsonResponse(500, ['ok' => false, 'error' => 'Failed to write upload chunk to Hostinger storage.']);
    }

    jsonResponse(200, [
        'ok' => true,
        'uploadId' => $uploadId,
        'chunkIndex' => $chunkIndex,
        'size' => $chunkSize,
    ]);
}

// 4B. Assemble & Validate Chunks (?action=chunk-finalize)
if ($action === 'chunk-finalize') {
    $kind = strtolower(trim((string)($_POST['kind'] ?? 'video'))) === 'video' ? 'video' : 'image';
    $maxAllowedBytes = $kind === 'video' ? $MAX_VIDEO_BYTES : $MAX_IMAGE_BYTES;

    $uploadId = strtolower(trim((string)($_POST['uploadId'] ?? '')));
    if (!preg_match('/^[a-f0-9]{16,40}$/', $uploadId)) {
        jsonResponse(400, ['ok' => false, 'error' => 'Invalid chunk upload ID.']);
    }
    $totalChunks = (int)($_POST['totalChunks'] ?? 0);
    if ($totalChunks < 1 || $totalChunks > 128) {
        jsonResponse(400, ['ok' => false, 'error' => 'Invalid totalChunks count.']);
    }

    $jobDir = $chunksRootDir . '/' . $uploadId;
    if (!is_dir($jobDir)) {
        jsonResponse(404, ['ok' => false, 'error' => 'Upload session expired or missing chunks.']);
    }

    $assembledPath = $jobDir . '/assembled.tmp';
    $out = @fopen($assembledPath, 'wb');
    if (!$out) {
        cleanupDirRecursive($jobDir);
        jsonResponse(500, ['ok' => false, 'error' => 'Failed to initialize final file assembly on Hostinger.']);
    }

    $totalBytes = 0;
    for ($i = 0; $i < $totalChunks; $i++) {
        $partPath = $jobDir . '/part_' . str_pad((string)$i, 4, '0', STR_PAD_LEFT);
        if (!is_file($partPath)) {
            fclose($out);
            cleanupDirRecursive($jobDir);
            jsonResponse(400, ['ok' => false, 'error' => 'Missing chunk #' . ($i + 1) . ' of ' . $totalChunks]);
        }
        $in = @fopen($partPath, 'rb');
        if (!$in) {
            fclose($out);
            cleanupDirRecursive($jobDir);
            jsonResponse(500, ['ok' => false, 'error' => 'Failed reading uploaded chunk #' . ($i + 1)]);
        }
        while (!feof($in)) {
            $buf = fread($in, 1048576);
            if ($buf === false) break;
            $len = strlen($buf);
            if ($len > 0) {
                $totalBytes += $len;
                if ($totalBytes > $maxAllowedBytes) {
                    fclose($in);
                    fclose($out);
                    cleanupDirRecursive($jobDir);
                    jsonResponse(413, [
                        'ok' => false,
                        'error' => ($kind === 'video' ? 'Video/GIF' : 'Image') . ' exceeds the maximum allowed upload limit.',
                    ]);
                }
                fwrite($out, $buf);
            }
        }
        fclose($in);
        @unlink($partPath);
    }
    fclose($out);

    $origName = (string)($_POST['origName'] ?? ($kind === 'video' ? 'preview.mp4' : 'bundle.webp'));
    $defaultFolder = $kind === 'video' ? 'product-videos' : 'products';
    $folderRaw = (string)($_POST['folder'] ?? $defaultFolder);
    $nameHintRaw = (string)($_POST['nameHint'] ?? $origName);

    validateAndPersistMediaFile(
        $assembledPath,
        $origName,
        $kind,
        $folderRaw,
        $nameHintRaw,
        $totalBytes,
        false,
        $UPLOAD_ROOT_DIR,
        $MAX_IMAGE_BYTES,
        $MAX_VIDEO_BYTES,
        $jobDir
    );
}

// 4C. Standard Single-Request Media Upload (multipart/form-data field "file", kind=image|video)
if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
    jsonResponse(400, ['ok' => false, 'error' => 'Missing uploaded media file (or file exceeds PHP post_max_size/upload_max_filesize).']);
}

$kind = strtolower(trim((string)($_POST['kind'] ?? 'image'))) === 'video' ? 'video' : 'image';
$file = $_FILES['file'];
if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    $errCode = (int)($file['error'] ?? -1);
    if ($errCode === UPLOAD_ERR_INI_SIZE || $errCode === UPLOAD_ERR_FORM_SIZE) {
        jsonResponse(413, ['ok' => false, 'error' => 'File exceeds Hostinger PHP upload limit. Ensure .user.ini sets upload_max_filesize=110M and post_max_size=120M.']);
    }
    jsonResponse(400, ['ok' => false, 'error' => 'Upload error code: ' . $errCode]);
}

$tmpPath = (string)($file['tmp_name'] ?? '');
if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
    jsonResponse(400, ['ok' => false, 'error' => 'Invalid temporary upload file.']);
}

$defaultFolder = $kind === 'video' ? 'product-videos' : 'products';
validateAndPersistMediaFile(
    $tmpPath,
    (string)($file['name'] ?? ($kind === 'video' ? 'preview.mp4' : 'bundle.webp')),
    $kind,
    (string)($_POST['folder'] ?? $defaultFolder),
    (string)($_POST['nameHint'] ?? $file['name'] ?? 'bundle'),
    (int)($file['size'] ?? 0),
    true,
    $UPLOAD_ROOT_DIR,
    $MAX_IMAGE_BYTES,
    $MAX_VIDEO_BYTES
);
