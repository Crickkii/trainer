@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-bank.ps1"
if "%1"=="" pause
