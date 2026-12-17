param(
    [string]$ExePath = "E:\TEmp\rust-office\MrOffice.exe"
)

if (-not (Test-Path $ExePath)) {
    Write-Error "Khong tim thay file: $ExePath"
    exit 1
}

$progId = "MrOffice.Document"
$friendlyName = "MrOffice"
$extensions = @(".docx", ".doc", ".md", ".markdown", ".rodoc", ".xlsx", ".xls", ".csv", ".rosheet", ".pptx", ".roslide", ".pdf")

# 1. Register ProgID in HKCU\Software\Classes (no Admin required)
$progKey = "HKCU:\Software\Classes\$progId"
New-Item -Path "$progKey\DefaultIcon" -Force | Out-Null
New-Item -Path "$progKey\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path $progKey -Name "(Default)" -Value $friendlyName
Set-ItemProperty -Path $progKey -Name "FriendlyTypeName" -Value $friendlyName
Set-ItemProperty -Path "$progKey\DefaultIcon" -Name "(Default)" -Value "`"$ExePath`",0"
Set-ItemProperty -Path "$progKey\shell\open\command" -Name "(Default)" -Value "`"$ExePath`" `"%1`""

# 2. Register Applications entry for Windows "Open with" & Default Apps
$appKey = "HKCU:\Software\Classes\Applications\MrOffice.exe"
New-Item -Path "$appKey\shell\open\command" -Force | Out-Null
New-Item -Path "$appKey\SupportedTypes" -Force | Out-Null
Set-ItemProperty -Path $appKey -Name "FriendlyAppName" -Value $friendlyName
Set-ItemProperty -Path "$appKey\shell\open\command" -Name "(Default)" -Value "`"$ExePath`" `"%1`""

# 3. Register Capabilities & RegisteredApplications (Windows 10/11 Default Apps)
$capKey = "HKCU:\Software\DocStudio\Capabilities"
New-Item -Path "$capKey\FileAssociations" -Force | Out-Null
Set-ItemProperty -Path $capKey -Name "ApplicationName" -Value $friendlyName
Set-ItemProperty -Path $capKey -Name "ApplicationDescription" -Value "MrOffice Pro — Word, Excel, PowerPoint, PDF Pro & Image Studio (Phat trien boi Nguyen Thanh)"
New-Item -Path "HKCU:\Software\RegisteredApplications" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\RegisteredApplications" -Name "DocStudio" -Value "Software\DocStudio\Capabilities"

# 4. Associate each extension
foreach ($ext in $extensions) {
    $extKey = "HKCU:\Software\Classes\$ext"
    New-Item -Path "$extKey\OpenWithProgids" -Force | Out-Null
    Set-ItemProperty -Path $extKey -Name "(Default)" -Value $progId
    New-ItemProperty -Path "$extKey\OpenWithProgids" -Name $progId -PropertyType String -Value "" -Force | Out-Null
    Set-ItemProperty -Path "$appKey\SupportedTypes" -Name $ext -Value ""
    Set-ItemProperty -Path "$capKey\FileAssociations" -Name $ext -Value $progId
    Write-Output "OK: Da gan $ext -> $progId"
}

# 5. Notify Windows Explorer to refresh file associations immediately
$shell32 = Add-Type -MemberDefinition @'
[DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
public static extern void SHChangeNotify(int wEventId, int uFlags, IntPtr dwItem1, IntPtr dwItem2);
'@ -Name "Win32ShellNotify" -Namespace "DocStudio" -PassThru
$shell32::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)

Write-Output "HOAN TAT: Doc Studio da duoc dat lam ung dung mo mac dinh cho $($extensions -join ', ')."
