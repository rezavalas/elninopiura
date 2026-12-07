@echo off
rem Instalador del Tablero El Nino Piura para Windows: crea el icono de Gotita en el Escritorio y en el menu Inicio.
rem La app se abre en su propia ventana (Chrome o Edge en modo aplicacion). No instala nada mas.
setlocal
set "APP=https://rezavalas.github.io/elninopiura/"
set "DIR=%LOCALAPPDATA%\ElNinoPiura"
echo.
echo   Instalando el Tablero El Nino Piura ...
if not exist "%DIR%" mkdir "%DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$app=$env:APP; $dir=$env:DIR; $png=Join-Path $dir 'icono-192.png'; $ico=Join-Path $dir 'el-nino-piura.ico';" ^
  "[Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest ($app+'icono-192.png') -OutFile $png -UseBasicParsing;" ^
  "$b=[IO.File]::ReadAllBytes($png); $ms=New-Object IO.MemoryStream; $w=New-Object IO.BinaryWriter($ms);" ^
  "$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]1); $w.Write([Byte]192); $w.Write([Byte]192); $w.Write([Byte]0); $w.Write([Byte]0);" ^
  "$w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$b.Length); $w.Write([UInt32]22); $w.Write($b); $w.Flush(); [IO.File]::WriteAllBytes($ico,$ms.ToArray());" ^
  "$nav=$null; foreach($n in 'chrome.exe','msedge.exe'){ foreach($r in 'HKCU:','HKLM:'){ $k=$r+'\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\'+$n; if(-not $nav -and (Test-Path $k)){ $nav=(Get-Item $k).GetValue('') } } };" ^
  "if(-not $nav){ foreach($p in ${env:ProgramFiles},${env:ProgramFiles(x86)},$env:LOCALAPPDATA){ foreach($s in 'Google\Chrome\Application\chrome.exe','Microsoft\Edge\Application\msedge.exe'){ $f=Join-Path $p $s; if(-not $nav -and (Test-Path $f)){ $nav=$f } } } };" ^
  "if(-not $nav){ throw 'No encontre Chrome ni Edge en esta PC.' };" ^
  "$nom='Tablero El Ni'+[char]0xF1+'o Piura'; $sh=New-Object -ComObject WScript.Shell;" ^
  "foreach($d in [Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs')){ $l=$sh.CreateShortcut((Join-Path $d ($nom+'.lnk'))); $l.TargetPath=$nav; $l.Arguments='--app='+$app; $l.IconLocation=$ico+',0'; $l.WorkingDirectory=$dir; $l.Description=$nom+' - pronostico, lluvia y rios de Piura'; $l.Save() };" ^
  "Write-Host ('   Listo: icono de Gotita creado en el Escritorio y en el menu Inicio (' + (Split-Path $nav -Leaf) + ').');" ^
  "if(-not $env:ENP_SIN_ABRIR){ Start-Process $nav ('--app='+$app) }"
if errorlevel 1 (
  echo   No se pudo completar la instalacion. Envie una captura de esta ventana.
  pause
  exit /b 1
)
echo.
if not defined ENP_SIN_ABRIR timeout /t 5 >nul
