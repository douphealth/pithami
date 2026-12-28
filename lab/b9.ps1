param([string]$JS, [string]$Runs, [int]$N = 3, [int]$Limit = 560)
# Runs: "tag|dep|set|mode;tag|dep|set|mode" ; every run is split into N parts, at most 7 processes at once; the sums are printed at the end
$env:Path = 'C:\Users\Papal\claude-tools\node-v26.15.0-win-x64;' + $env:Path; $env:JS = $JS
$here = Split-Path $MyInvocation.MyCommand.Path; Set-Location $here
$q = New-Object System.Collections.Queue; $list = @()
foreach ($r in $Runs.Split(';')) { $a = $r.Split('|'); $list += , $a; for ($i = 0; $i -lt $N; $i++) { $q.Enqueue(@($a[0], $a[1], $a[2], $a[3], $i, $a[4], $a[5])) } }
$live = @(); $end = (Get-Date).AddSeconds($Limit)
while (($q.Count -or $live.Count) -and (Get-Date) -lt $end) {
  while ($q.Count -and $live.Count -lt 7) { $j = $q.Dequeue(); $env:TAG = $j[0]; $env:DEP = $j[1]; $env:SET = $j[2]; $env:NET = $j[5]; $env:WALL = $j[6]; $o = "$here\out9\$($j[0])-$($j[2])-$($j[3]).$($j[4])"; $live += Start-Process node -ArgumentList 'b9.mjs', 'x', $j[3], "$($j[4])/$N" -NoNewWindow -PassThru -RedirectStandardOutput "$o.txt" -RedirectStandardError "$o.err" }
  Start-Sleep -Milliseconds 400; $live = @($live | Where-Object { -not $_.HasExited })
}
if ($live.Count) { "not finished: $($live.Count)"; $live | ForEach-Object { Stop-Process -Id $_.Id -Force } }
foreach ($a in $list) { $env:TAG = $a[0]; $env:SET = $a[2]; node b9-sum.mjs $a[3] $N }
