# PHP, Ruby, shell (bash/sh/zsh), PowerShell / Windows

## PHP / Laravel (PHPStan 2.x)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `Model::create($request->all())` mass assignment | `$request->validated()` + `$fillable` | Larastan; Semgrep `p/laravel` (UNVERIFIED) |
| Interpolated raw SQL | bindings `DB::select('... ?', [$id])` | `psalm --taint-analysis` |
| Pre-11 structure (`Http/Kernel.php`, `$casts` property) | `bootstrap/app.php`, `casts()` | `php artisan route:list`; Rector (set names UNVERIFIED) |
| N+1 in Blade | `with()` | `Model::preventLazyLoading()` in non-prod |
| Untyped code, `mixed` everywhere, loose `==` | types, `===`, `declare(strict_types=1)` | PHPStan level 10 (2.0: strict about implicit mixed); PHP-CS-Fixer `declare_strict_types` (UNVERIFIED) |
| PHP 5/7 idioms (`array()`, no `match`/enums/promotion) | modern syntax | Rector |

## Ruby / Rails (RuboCop 1.93, rubocop-performance)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `permit!`, mass assignment; `where("name = '#{n}'")` | strong params; `where(name: n)` | Brakeman |
| N+1 | `includes` | Bullet `raise = true` / `strict_loading` |
| Removed APIs (`update_attributes`, `before_filter`) | current Rails API | test suite; `rubocop-rails` |
| Unsafe/irreversible migrations | reversible, batched | `strong_migrations` |
| `for x in xs`, `x && x.foo`, nested ifs, `+` strings | `each`, `&.`, guard clauses, interpolation | `Style/For`, `Style/SafeNavigation`, `Style/GuardClause`, `Style/StringConcatenation` |
| `select.first`, `map.flatten`, `map.compact`, `keys.include?` | `detect`, `flat_map`, `filter_map`, `key?` | `Performance/Detect`, `Performance/FlatMap`, `Performance/MapCompact`, `Performance/InefficientHashSearch` |
| `rescue Exception`, empty rescue, `OpenStruct` | specific errors; Struct/Data | `Lint/RescueException`, `Lint/SuppressedException`, `Style/OpenStructUse` |

## Shell (ShellCheck)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| No strict mode | `set -euo pipefail` (bash; not old `dash`) | shellcheck |
| Unquoted `$var`/`$(cmd)`/`$@` | quote | `SC2086`, `SC2046`, `SC2068` |
| `rm -rf $DIR/*` with an empty var | `rm -rf -- "${DIR:?}"/*`, after echoing it | `SC2115`; `block_destructive` hook |
| `cd dir` unchecked; `local x=$(cmd)`; `$?` checks | `cd dir \|\| exit`; split declare/assign; `if ! cmd` | `SC2164`, `SC2155`, `SC2181` |
| Parsing `ls`, `for f in $(find)`; `read` without `-r` | globs, `find -exec`, `while read -r` | `SC2012`, `SC2045`, `SC2044`, `SC2162`, `SC2207` |
| Bashisms under `#!/bin/sh`; no shebang | match the shebang | `SC3010`, `SC3040` (SC30xx), `SC2148`; `checkbashisms` |
| GNU-only flags on macOS (`sed -i`, `date -d`, `readlink -f`, `grep -P`) | portable forms | CI on `macos-latest` |
| CRLF in `.sh` -> `bad interpreter` | `.gitattributes` `*.sh text eol=lf` | `scan_diff` crlf-shell-script |
| `curl ... \| sh` installers | pinned version + checksum | `scan_diff` pipe-to-shell |

## PowerShell / Windows (PSScriptAnalyzer)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Bash sent to PowerShell/cmd (`&&` in 5.1, heredocs, `export`, `rm -rf`) | detect shell first (`$PSVersionTable`); `;`, `$env:X = ...`, `Remove-Item` | `PSUseCompatibleSyntax` (**disabled by default**; set `TargetVersions`) |
| PS 5.1 vs 7 (`&&`, `??`, ternary, default encoding) | `#Requires -Version 7` or 5.1-compatible code | `PSUseCompatibleSyntax`, `PSUseCompatibleCommands` |
| Aliases / positional params (`ls`, `%`, `?`) | full cmdlet names, named params | `PSAvoidUsingCmdletAliases`, `PSAvoidUsingPositionalParameters` |
| `Write-Host` for data; `Invoke-Expression`; `Get-WmiObject` | `Write-Output`; direct calls; `Get-CimInstance` | `PSAvoidUsingWriteHost`, `PSAvoidUsingInvokeExpression`, `PSAvoidUsingWMICmdlet` |
| `$x -eq $null`; empty `catch`; plain-text passwords | `$null -eq $x`; handle; `SecureString`/vault | `PSPossibleIncorrectComparisonWithNull`, `PSAvoidUsingEmptyCatchBlock`, `PSAvoidUsingPlainTextForPassword` |
| State change without `-WhatIf` | `SupportsShouldProcess` | `PSUseShouldProcessForStateChangingFunctions` |
| Hard-coded `/` or `\`, `MAX_PATH`, spaces in paths | `Join-Path`/`path.join`/`pathlib`; quote paths | tests on `windows-latest` |
| Case-insensitive FS hides `./Button` vs `button.tsx` | match case exactly | `forceConsistentCasingInFileNames`; Linux CI |
| `chmod +x` (no effect on NTFS) | `git update-index --chmod=+x file` | CI runs the script on Linux |
| `Remove-Item -Recurse -Force` / `rd /s /q` on broad paths | literal relative path inside the repo, after `dir` | `block_destructive` hook |
