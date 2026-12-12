param([Parameter(Mandatory)][string] $ModulePath)
$ErrorActionPreference = 'Stop'
Import-Module -Name $ModulePath -ErrorAction Stop
$installer = Join-Path -Path (Split-Path -Parent $PSScriptRoot) -ChildPath 'install.ps1'
foreach ($script in @($installer, $PSCommandPath)) {
    $findings = @(Invoke-ScriptAnalyzer -Path $script -Severity Error, Warning)
    if ($findings.Count) {
        $findings | Format-Table -AutoSize | Out-Host
        throw "PowerShell analysis failed for $script"
    }
}
