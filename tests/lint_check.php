<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — PHP Syntax Lint Check
 * Uses `php -l` when exec() is enabled, otherwise falls back to token_get_all().
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

$root = dirname(__DIR__);
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
$files = [];

foreach ($it as $info) {
    if (!$info->isFile() || strtolower($info->getExtension()) !== 'php') {
        continue;
    }
    $path = str_replace('\\', '/', $info->getPathname());
    if (str_contains($path, '/.git/') || str_contains($path, '/storage/')) {
        continue;
    }
    $files[] = $info->getPathname();
}
sort($files);

$canExec = function_exists('exec') && !in_array('exec', array_map('trim', explode(',', (string) ini_get('disable_functions'))), true);
$errors = [];

foreach ($files as $file) {
    $rel = ltrim(str_replace($root, '', $file), '/\\');
    if ($canExec) {
        $out = [];
        $code = 0;
        exec(escapeshellarg(PHP_BINARY) . ' -l ' . escapeshellarg($file) . ' 2>&1', $out, $code);
        if ($code !== 0) {
            $errors[] = "{$rel}: " . implode(' ', $out);
        }
    } else {
        $src = file_get_contents($file);
        if ($src === false || !str_starts_with(ltrim($src), '<?php')) {
            $errors[] = "{$rel}: Missing opening <?php tag";
            continue;
        }
        try {
            token_get_all($src, TOKEN_PARSE);
        } catch (ParseError $e) {
            $errors[] = "{$rel}: " . $e->getMessage() . ' on line ' . $e->getLine();
        }
    }
}

echo 'Checked ' . count($files) . " PHP files.\n";
if ($errors !== []) {
    foreach ($errors as $err) {
        echo 'SYNTAX ERROR: ' . $err . "\n";
    }
    exit(1);
}
echo "All PHP files passed syntax check.\n";
exit(0);
