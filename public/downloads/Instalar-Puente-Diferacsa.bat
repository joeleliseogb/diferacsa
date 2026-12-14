@echo off
chcp 65001 >nul
title Instalador Automatico - Puente de Impresion Diferacsa ERP
color 0B

echo ============================================================================
echo   DIFERACSA ERP - INSTALADOR AUTOMATICO DE IMPRESION SILENCIOSA (WINDOWS)
echo ============================================================================
echo.
echo   Este asistente configurara automaticamente esta PC de caja:
echo     1. Instala el Puente Local ESC/POS en %%LOCALAPPDATA%%\Diferacsa\PrintBridge
echo     2. Lo registra en el Inicio de Windows (oculto, sin ventana negra)
echo     3. Crea el acceso directo "Diferacsa TPV" en el Escritorio (--kiosk-printing)
echo     4. Inicia el servicio y verifica las impresoras instaladas en Windows
echo.

set "INSTALL_DIR=%LOCALAPPDATA%\Diferacsa\PrintBridge"
set "BRIDGE_URL=https://diferacsa.sa.com.gt/downloads/diferacsa-print-bridge.ps1"
set "PS1_FILE=%INSTALL_DIR%\diferacsa-print-bridge.ps1"
set "VBS_FILE=%INSTALL_DIR%\run-hidden.vbs"
set "UNINSTALL_FILE=%INSTALL_DIR%\Desinstalar-Puente-Diferacsa.bat"

if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

echo [1/5] Deteniendo cualquier instancia previa del puente...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*diferacsa-print-bridge.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

echo [2/5] Instalando motor de impresion (diferacsa-print-bridge.ps1)...
if exist "%~dp0diferacsa-print-bridge.ps1" (
    copy /Y "%~dp0diferacsa-print-bridge.ps1" "%PS1_FILE%" >nul
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%BRIDGE_URL%' -OutFile '%PS1_FILE%' -UseBasicParsing"
)

if not exist "%PS1_FILE%" (
    color 0C
    echo.
    echo [ERROR] No se pudo descargar diferacsa-print-bridge.ps1 desde %BRIDGE_URL%.
    echo Verifica tu conexion a internet e intenta de nuevo.
    pause
    exit /b 1
)

echo [3/5] Creando lanzador oculto y registro de Inicio Automatico de Windows...
(
    echo Set WshShell = CreateObject^("WScript.Shell"^)
    echo WshShell.Run "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File ""%PS1_FILE%""", 0, False
) > "%VBS_FILE%"

reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "DiferacsaPrintBridge" /t REG_SZ /d "wscript.exe \"%VBS_FILE%\"" /f >nul

(
    echo @echo off
    echo title Desinstalador - Puente de Impresion Diferacsa
    echo powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*diferacsa-print-bridge.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
    echo reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "DiferacsaPrintBridge" /f ^>nul 2^>^&1
    echo if exist "%%USERPROFILE%%\Desktop\Diferacsa TPV.lnk" del /F /Q "%%USERPROFILE%%\Desktop\Diferacsa TPV.lnk"
    echo echo Puente de Impresion Diferacsa detenido y eliminado del inicio de Windows.
    echo pause
) > "%UNINSTALL_FILE%"

echo [4/5] Creando acceso directo "Diferacsa TPV" en el Escritorio (--kiosk-printing)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$browser = @(" ^
  "  'C:\Program Files\Google\Chrome\Application\chrome.exe'," ^
  "  'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'," ^
  "  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'," ^
  "  'C:\Program Files\Microsoft\Edge\Application\msedge.exe'" ^
  ") | Where-Object { Test-Path $_ } | Select-Object -First 1;" ^
  "if ($browser) {" ^
  "  $ws = New-Object -ComObject WScript.Shell;" ^
  "  $desk = [Environment]::GetFolderPath('Desktop');" ^
  "  $sc = $ws.CreateShortcut((Join-Path $desk 'Diferacsa TPV.lnk'));" ^
  "  $sc.TargetPath = $browser;" ^
  "  $sc.Arguments = '--kiosk-printing --app=https://diferacsa.sa.com.gt/tpv';" ^
  "  $sc.Description = 'Diferacsa ERP - Punto de Venta (Impresion Directa)';" ^
  "  $sc.Save();" ^
  "  Write-Host ('      Acceso directo creado usando: ' + $browser);" ^
  "} else {" ^
  "  Write-Host '      No se encontro Chrome ni Edge en rutas estandar (omitido).';" ^
  "}"

echo [5/5] Iniciando Puente Local en segundo plano y verificando impresoras...
start "" wscript.exe "%VBS_FILE%"
timeout /t 3 /nobreak >nul

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "try {" ^
  "  $r = Invoke-RestMethod -Uri 'http://127.0.0.1:18421/printers' -TimeoutSec 5;" ^
  "  Write-Host '';" ^
  "  Write-Host '  [OK] PUENTE ACTIVO EN http://127.0.0.1:18421' -ForegroundColor Green;" ^
  "  Write-Host ('  Equipo: ' + $r.host + ' | Impresoras detectadas: ' + $r.printers.Count) -ForegroundColor Cyan;" ^
  "  foreach ($p in $r.printers) {" ^
  "    $def = if ($p.isDefault) { ' (Predeterminada)' } else { '' };" ^
  "    Write-Host ('    - ' + $p.name + $def + ' [' + $p.port + ']');" ^
  "  }" ^
  "} catch {" ^
  "  Write-Host '  [AVISO] El puente se instalo pero tardo en responder. Recarga /settings/terminal y pulsa Detectar Impresoras.' -ForegroundColor Yellow;" ^
  "}"

echo.
echo ============================================================================
echo   INSTALACION COMPLETADA CON EXITO
echo   Ahora regresa a https://diferacsa.sa.com.gt/settings/terminal
echo   y haz clic en "Detectar Impresoras de Windows".
echo   (Desinstalador guardado en: %UNINSTALL_FILE%)
echo ============================================================================
echo.
pause
