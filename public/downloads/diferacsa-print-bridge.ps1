# ==============================================================================
# Diferacsa ERP - Puente Local de Impresion Silenciosa para Windows (ESC/POS + Spooler)
# Escucha unicamente en http://127.0.0.1:18421 (solo accesible desde esta PC)
# Sin dependencias externas: usa PowerShell nativo + winspool.drv de Windows.
# ==============================================================================

param(
    [int]$Port = 18421
)

$ErrorActionPreference = "Stop"

# Cargar P/Invoke a winspool.drv para impresion RAW ESC/POS directa sin ventana
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class DiferacsaRawPrinter {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);

    [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

    public static void SendBytes(string printerName, byte[] bytes) {
        IntPtr hPrinter;
        if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
            throw new Exception("No se pudo abrir la impresora: " + printerName + " (Error Win32 " + Marshal.GetLastWin32Error() + ")");
        }
        try {
            DOCINFOA di = new DOCINFOA();
            di.pDocName = "Diferacsa ERP Ticket";
            di.pDataType = "RAW";
            if (!StartDocPrinter(hPrinter, 1, di)) {
                throw new Exception("Error iniciando documento en " + printerName);
            }
            try {
                if (!StartPagePrinter(hPrinter)) {
                    throw new Exception("Error iniciando pagina en " + printerName);
                }
                IntPtr unmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
                try {
                    Marshal.Copy(bytes, 0, unmanagedBytes, bytes.Length);
                    int written = 0;
                    if (!WritePrinter(hPrinter, unmanagedBytes, bytes.Length, out written)) {
                        throw new Exception("Error escribiendo datos RAW en " + printerName);
                    }
                } finally {
                    Marshal.FreeCoTaskMem(unmanagedBytes);
                    EndPagePrinter(hPrinter);
                }
            } finally {
                EndDocPrinter(hPrinter);
            }
        } finally {
            ClosePrinter(hPrinter);
        }
    }
}
"@

function Get-DefaultPrinterName {
    try {
        $def = Get-CimInstance -ClassName Win32_Printer | Where-Object { $_.Default -eq $true } | Select-Object -First 1
        if ($def) { return $def.Name }
    } catch {}
    $first = Get-Printer | Select-Object -First 1
    if ($first) { return $first.Name }
    return ""
}

function Get-InstalledPrintersJson {
    $defaultName = Get-DefaultPrinterName
    $items = @()
    foreach ($p in (Get-Printer | Sort-Object Name)) {
        $items += [PSCustomObject]@{
            name      = [string]$p.Name
            driver    = [string]$p.DriverName
            port      = [string]$p.PortName
            isDefault = ([string]$p.Name -eq $defaultName)
            status    = [string]$p.PrinterStatus
        }
    }
    return [PSCustomObject]@{
        ok       = $true
        host     = $env:COMPUTERNAME
        version  = "1.0.0"
        printers = $items
    } | ConvertTo-Json -Depth 4
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Diferacsa ERP - Puente Local de Impresion Activo" -ForegroundColor Green
Write-Host "  Escuchando en: $prefix" -ForegroundColor White
Write-Host "  Equipo: $env:COMPUTERNAME" -ForegroundColor Gray
Write-Host "  Presiona Ctrl+C para detener." -ForegroundColor Gray
Write-Host "============================================================" -ForegroundColor Cyan

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $req = $context.Request
        $res = $context.Response

        # CORS seguro + Private Network Access (Chrome/Edge HTTPS -> 127.0.0.1)
        $origin = $req.Headers["Origin"]
        if ($origin -and ($origin -eq "https://diferacsa.sa.com.gt" -or $origin -match "^http://(localhost|127\.0\.0\.1)(:\d+)?$")) {
            $res.Headers.Add("Access-Control-Allow-Origin", $origin)
        } else {
            $res.Headers.Add("Access-Control-Allow-Origin", "https://diferacsa.sa.com.gt")
        }
        $res.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        $res.Headers.Add("Access-Control-Allow-Headers", "Content-Type")
        $res.Headers.Add("Access-Control-Allow-Private-Network", "true")

        if ($req.HttpMethod -eq "OPTIONS") {
            $res.StatusCode = 204
            $res.Close()
            continue
        }

        try {
            $path = $req.Url.AbsolutePath.TrimEnd("/")
            if ($req.HttpMethod -eq "GET" -and ($path -eq "" -or $path -eq "/health")) {
                $payload = ([PSCustomObject]@{ ok = $true; host = $env:COMPUTERNAME; version = "1.0.0" } | ConvertTo-Json)
                $buf = [System.Text.Encoding]::UTF8.GetBytes($payload)
                $res.ContentType = "application/json; charset=utf-8"
                $res.StatusCode = 200
                $res.OutputStream.Write($buf, 0, $buf.Length)
            }
            elseif ($req.HttpMethod -eq "GET" -and $path -eq "/printers") {
                $payload = Get-InstalledPrintersJson
                $buf = [System.Text.Encoding]::UTF8.GetBytes($payload)
                $res.ContentType = "application/json; charset=utf-8"
                $res.StatusCode = 200
                $res.OutputStream.Write($buf, 0, $buf.Length)
            }
            elseif ($req.HttpMethod -eq "POST" -and $path -eq "/print") {
                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $bodyRaw = $reader.ReadToEnd()
                $body = $bodyRaw | ConvertFrom-Json

                $targetPrinter = if ($body.printerName) { [string]$body.printerName } else { Get-DefaultPrinterName }
                if ([string]::IsNullOrWhiteSpace($targetPrinter)) {
                    throw "No se encontro ninguna impresora instalada en Windows."
                }
                $copies = if ($body.copies -and [int]$body.copies -ge 1) { [Math]::Min(3, [int]$body.copies) } else { 1 }

                if ($body.mode -eq "raw_escpos" -and $body.rawBase64) {
                    $rawBytes = [System.Convert]::FromBase64String([string]$body.rawBase64)
                    for ($i = 0; $i -lt $copies; $i++) {
                        [DiferacsaRawPrinter]::SendBytes($targetPrinter, $rawBytes)
                    }
                    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] RAW ESC/POS enviado a '$targetPrinter' ($copies copia(s), $($rawBytes.Length) bytes)" -ForegroundColor Green
                }
                elseif ($body.mode -eq "html" -and $body.html) {
                    $tmpFile = Join-Path $env:TEMP ("diferacsa_print_" + [Guid]::NewGuid().ToString("N") + ".html")
                    Set-Content -Path $tmpFile -Value ([string]$body.html) -Encoding UTF8
                    for ($i = 0; $i -lt $copies; $i++) {
                        Start-Process -FilePath "mshtml.dll" -ArgumentList "PrintHTML `"$tmpFile`" `"$targetPrinter`"" -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue
                    }
                    Start-Sleep -Milliseconds 500
                    Remove-Item -Path $tmpFile -Force -ErrorAction SilentlyContinue
                    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] HTML enviado a '$targetPrinter' ($copies copia(s))" -ForegroundColor Green
                }
                else {
                    throw "Payload de impresion invalido (se esperaba raw_escpos o html)."
                }

                $okJson = ([PSCustomObject]@{ ok = $true; printer = $targetPrinter; copies = $copies } | ConvertTo-Json)
                $buf = [System.Text.Encoding]::UTF8.GetBytes($okJson)
                $res.ContentType = "application/json; charset=utf-8"
                $res.StatusCode = 200
                $res.OutputStream.Write($buf, 0, $buf.Length)
            }
            else {
                $res.StatusCode = 404
            }
        }
        catch {
            $errMsg = $_.Exception.Message
            Write-Host "[ERROR] $errMsg" -ForegroundColor Red
            $errJson = ([PSCustomObject]@{ ok = $false; error = $errMsg } | ConvertTo-Json)
            $buf = [System.Text.Encoding]::UTF8.GetBytes($errJson)
            $res.ContentType = "application/json; charset=utf-8"
            $res.StatusCode = 500
            $res.OutputStream.Write($buf, 0, $buf.Length)
        }
        finally {
            $res.Close()
        }
    }
}
finally {
    $listener.Stop()
    $listener.Close()
}
