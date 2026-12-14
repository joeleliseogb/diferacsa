@echo off
title Diferacsa ERP - Puente Local de Impresion
echo Iniciando Puente Local de Impresion Diferacsa (http://127.0.0.1:18421)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0diferacsa-print-bridge.ps1"
pause
