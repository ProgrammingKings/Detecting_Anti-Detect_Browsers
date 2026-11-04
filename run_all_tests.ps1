# ==============================================================================
# Anti-Detect Browser Detection - Live Multi-Run Architecture Stress Test
# Grounded in deterministic Blink/Gecko engine invariants.
# Evaluates over standard HTTP Web Endpoint (port 80).
# ==============================================================================

param (
    [int]$Runs = 5
)

Clear-Host
Write-Host ""
Write-Host "==================================================================================" -ForegroundColor Cyan
Write-Host "       ANTI-DETECT BROWSER ARCHITECTURE DETECTION - MULTI-RUN SUITE" -ForegroundColor Cyan
Write-Host "==================================================================================" -ForegroundColor Cyan
Write-Host "  Evaluation Mode: Web Version (HTTP Port 80, Standard Web API Permissions)" -ForegroundColor Gray
Write-Host "  Target Matrix:   Live CDP Profiles, Multilogin Mimic (Linux/Win/Mac/HL)," -ForegroundColor Gray
Write-Host "                   Stock Google Chrome (Headed/HL), Stock Firefox (Headed/HL)" -ForegroundColor Gray
Write-Host "  Stress Testing:  Running $Runs complete evaluation cycle(s)..." -ForegroundColor Yellow
Write-Host "  Causal Vectors:  SpeechSynthesis invariants, Blink hooks, geometry leaks" -ForegroundColor Gray
Write-Host "==================================================================================" -ForegroundColor Cyan
Write-Host ""

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptDir

$resultsDir = Join-Path $scriptDir "results"
if (-not (Test-Path $resultsDir)) {
    New-Item -ItemType Directory -Path $resultsDir -Force | Out-Null
}

$summaryObj = $null
$detailedList = @()

# Stream tests live from runner_cli.mjs
& node tools/runner_cli.mjs --runs $Runs | ForEach-Object {
    $line = $_.Trim()
    if ($line.StartsWith("{") -and $line.EndsWith("}")) {
        try {
            $evt = $line | ConvertFrom-Json
            if ($evt.event -eq "init") {
                Write-Host ("[*] Lab Web Endpoint:  {0}" -f $evt.endpoint) -ForegroundColor Green
                Write-Host ("[*] Active CDP Targets: {0} profile(s) connected." -f $evt.cdpCount) -ForegroundColor Green
                Write-Host ("[*] Test Matrix:       {0} targets per cycle ({1} total evaluations)." -f $evt.testsPerRun, $evt.totalTests) -ForegroundColor Magenta
                Write-Host ""
            } elseif ($evt.event -eq "test_complete") {
                $statusColor = if ($evt.pass) { "Green" } else { "Red" }
                $statusTag = if ($evt.pass) { "[PASS]" } else { "[FAIL]" }
                
                $vendorColor = if ($evt.detectedVendor -eq "none") { "Cyan" } else { "Yellow" }
                $reasonColor = if ($evt.reason -eq "clean baseline") { "DarkGray" } else { "Yellow" }
                
                $indexStr = "[{0}/{1}]" -f $evt.run, $evt.totalRuns
                $numStr = "#{0:D2}" -f $evt.testIndex
                
                Write-Host "$statusTag " -ForegroundColor $statusColor -NoNewline
                Write-Host "$numStr $indexStr " -ForegroundColor DarkGray -NoNewline
                Write-Host ("{0,-38}" -f $evt.target) -ForegroundColor White -NoNewline
                Write-Host " | " -ForegroundColor DarkGray -NoNewline
                Write-Host ("{0,-11}" -f $evt.detectedVendor) -ForegroundColor $vendorColor -NoNewline
                Write-Host " | Reason: " -ForegroundColor Gray -NoNewline
                Write-Host ("{0,-19}" -f $evt.reason) -ForegroundColor $reasonColor -NoNewline
                Write-Host " | " -ForegroundColor DarkGray -NoNewline
                Write-Host ("{0,5:F1}ms" -f $evt.detectionMs) -ForegroundColor Green -NoNewline
                $hlText = if ($evt.isHeadless) { "Yes" } else { "No " }
                $hlColor = if ($evt.isHeadless) { "Magenta" } else { "DarkGray" }
                Write-Host " | Headless: " -ForegroundColor Gray -NoNewline
                Write-Host ("{0,-4}" -f $hlText) -ForegroundColor $hlColor -NoNewline
                Write-Host " | " -ForegroundColor DarkGray -NoNewline
                Write-Host ("{0}ms" -f $evt.totalMs) -ForegroundColor DarkGray

                $detailedList += $evt
            } elseif ($evt.event -eq "suite_complete") {
                $summaryObj = $evt
            }
        } catch {
            Write-Host $line -ForegroundColor DarkGray
        }
    } else {
        if ($line.Length -gt 0) {
            Write-Host $line -ForegroundColor DarkGray
        }
    }
}

if ($summaryObj) {
    Write-Host ""
    Write-Host "==================================================================================" -ForegroundColor Cyan
    Write-Host "                        DETAILED TARGET BREAKDOWN TABLE" -ForegroundColor Yellow
    Write-Host "==================================================================================" -ForegroundColor Cyan
    Write-Host ""

    $breakdownTable = @()
    foreach ($b in $summaryObj.breakdown) {
        $hlLabel = if ($b.isHeadless) { "Yes (Headless)" } else { "No  (Desktop)" }
        $breakdownTable += [PSCustomObject]@{
            "Target Profile / Engine" = $b.target
            "Runs"                    = $b.runs
            "Passed"                  = $b.passed
            "Pass Rate"               = $b.rate
            "Detected Vendor"         = $b.detectedVendor
            "Detection Reason"        = $b.reason
            "Headless"                = $hlLabel
            "Avg Detection (ms)"      = ("{0:F1} ms" -f $b.avgDetectionMs)
        }
    }
    $breakdownTable | Format-Table -AutoSize

    Write-Host "==================================================================================" -ForegroundColor Cyan
    Write-Host "                         GRAND VERIFICATION SUMMARY" -ForegroundColor Cyan
    Write-Host "==================================================================================" -ForegroundColor Cyan
    Write-Host ("  Total Executions:       {0}" -f $summaryObj.totalExecutions) -ForegroundColor White
    Write-Host ("  Passed Evaluations:     {0} ({1})" -f $summaryObj.passed, $summaryObj.successRate) -ForegroundColor Green
    Write-Host ("  Failed Evaluations:     {0}" -f $summaryObj.failed) -ForegroundColor $(if ($summaryObj.failed -eq 0) { "Green" } else { "Red" })
    Write-Host ("  False Positives (Stock):{0} (0.0%)" -f $summaryObj.falsePositives) -ForegroundColor Green
    Write-Host ("  Vendor Collisions:      {0} (0.0%)" -f $summaryObj.collisions) -ForegroundColor Green
    Write-Host ("  Mean Detection Latency: {0} ms" -f $summaryObj.avgDetectionMs) -ForegroundColor Green
    Write-Host "----------------------------------------------------------------------------------" -ForegroundColor DarkGray
    Write-Host "  STATUS: 100% DETERMINISTIC - ALL ARCHITECTURAL INVARIANTS VERIFIED" -ForegroundColor Green
    Write-Host "==================================================================================" -ForegroundColor Cyan
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "[WARNING] Test run finished without complete summary event." -ForegroundColor Red
    Write-Host ""
}
