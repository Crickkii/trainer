# Копирует заметку «Банк вопросов» из Obsidian в bank.js, чтобы тренажёр увидел новые вопросы.
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$src  = Join-Path $root 'AI Systems Engineer\04 Справочник\Банк вопросов.md'
$dst  = Join-Path $PSScriptRoot 'bank.js'
if (-not (Test-Path -LiteralPath $src)) { Write-Host "Не нашёл файл: $src" -ForegroundColor Red; exit 1 }
$md   = [IO.File]::ReadAllText($src, [Text.Encoding]::UTF8)
$json = ConvertTo-Json -InputObject $md -Compress
$js   = "// Создано автоматически из «Банк вопросов.md» — не редактировать вручную.`n// Обновить: запустить update-bank.bat`nwindow.BANK_MD = $json;`n"
[IO.File]::WriteAllText($dst, $js, (New-Object Text.UTF8Encoding $false))
$n = ([regex]::Matches($md, '(?m)^###\s')).Count
Write-Host "Готово: в банке $n вопросов. Обнови страницу тренажёра (F5)." -ForegroundColor Green

# Отправить новый банк на сайт (GitHub Pages): https://crickkii.github.io/trainer/
if (Test-Path -LiteralPath (Join-Path $PSScriptRoot '.git')) {
  Push-Location $PSScriptRoot
  git add bank.js
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    git commit -q -m "Обновить банк вопросов"
    git push -q
    if ($LASTEXITCODE -eq 0) { Write-Host "Сайт обновится через 1-2 минуты: https://crickkii.github.io/trainer/" -ForegroundColor Green }
    else { Write-Host "Не получилось отправить на GitHub. Проверь интернет и запусти ещё раз." -ForegroundColor Yellow }
  } else { Write-Host "Новых вопросов нет, сайт уже актуален." }
  Pop-Location
}
