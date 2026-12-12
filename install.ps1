# Pass every argument unchanged to the shared installer. No profile edits.
$ErrorActionPreference = 'Stop'
$node = Get-Command -Name node -CommandType Application -ErrorAction Stop | Select-Object -First 1
$entry = Join-Path -Path $PSScriptRoot -ChildPath 'cli/ecu.mjs'
& $node.Source $entry setup @args
exit $LASTEXITCODE
