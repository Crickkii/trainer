# Копирует заметки «Банк вопросов» и «Шпаргалка команд» из Obsidian в bank.js, чтобы тренажёр увидел новое.
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$src  = Join-Path $root 'AI Systems Engineer\04 Справочник\Банк вопросов.md'
$cheatSrc = Join-Path $root 'AI Systems Engineer\04 Справочник\Шпаргалка команд.md'
$dst  = Join-Path $PSScriptRoot 'bank.js'
if (-not (Test-Path -LiteralPath $src)) { Write-Host "Не нашёл файл: $src" -ForegroundColor Red; exit 1 }
$md   = [IO.File]::ReadAllText($src, [Text.Encoding]::UTF8)
$json = ConvertTo-Json -InputObject $md -Compress
$cheat = ''
if (Test-Path -LiteralPath $cheatSrc) { $cheat = [IO.File]::ReadAllText($cheatSrc, [Text.Encoding]::UTF8) }
else { Write-Host "Шпаргалка команд не найдена, раздел команд будет пустым." -ForegroundColor Yellow }
$cheatJson = ConvertTo-Json -InputObject $cheat -Compress
$js   = "// Создано автоматически из «Банк вопросов.md» и «Шпаргалка команд.md» — не редактировать вручную.`n// Обновить: запустить update-bank.bat`nwindow.BANK_MD = $json;`nwindow.CHEAT_MD = $cheatJson;`n"
[IO.File]::WriteAllText($dst, $js, (New-Object Text.UTF8Encoding $false))
$n = ([regex]::Matches($md, '(?m)^###\s')).Count
$c = ([regex]::Matches($cheat, '(?m)^\|\s*[^|\-\s]')).Count
Write-Host "Готово: в банке $n вопросов, в шпаргалке ~$c строк (с заголовками таблиц). Обнови страницу тренажёра (F5)." -ForegroundColor Green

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
