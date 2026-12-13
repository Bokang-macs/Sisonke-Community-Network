<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Pure PHP 8 Test Runner
 * Usage (CLI): php tests/run_all.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

$suites = [
    'lint_check.php',
    'required_files_test.php',
    'matching_parser_test.php',
    'security_check.php',
    'approval_gate_test.php',
];

$failed = 0;
$total = count($suites);

echo "=== Sisonke Community Network — PHP 8 Test Suite ===\n";
echo 'PHP Version: ' . PHP_VERSION . "\n\n";

foreach ($suites as $file) {
    $path = __DIR__ . '/' . $file;
    echo ">>> Running {$file} ...\n";
    if (!is_file($path)) {
        echo "FAIL: Missing test file {$file}\n\n";
        $failed++;
        continue;
    }

    $output = [];
    $exitCode = 1;
    $phpBin = escapeshellarg(PHP_BINARY);
    $script = escapeshellarg($path);
    exec("{$phpBin} {$script} 2>&1", $output, $exitCode);

    foreach ($output as $line) {
        echo '  ' . $line . "\n";
    }
    if ($exitCode !== 0) {
        echo "FAIL: {$file} (exit {$exitCode})\n\n";
        $failed++;
    } else {
        echo "PASS: {$file}\n\n";
    }
}

$passed = $total - $failed;
echo "=== Summary: {$passed}/{$total} suites passed ===\n";
exit($failed === 0 ? 0 : 1);
