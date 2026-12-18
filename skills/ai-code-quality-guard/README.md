# ai-code-quality-guard

Skill untuk tim developer yang memakai AI coding agent (Claude Code, Codex, GitHub Copilot, Cursor, Gemini CLI, dan tool lain yang membaca `SKILL.md` atau `AGENTS.md`). Tujuannya ada tiga: mencegah kesalahan yang paling sering dibuat agent, memastikan "selesai" berarti **terbukti** selesai, dan menjaga agent tetap mengerjakan **hanya** yang diminta. Skill ini berlaku untuk semua bahasa dan stack, di Windows, macOS, maupun Linux.

## Kenapa perlu (ringkas)

| Temuan | Sumber |
|---|---|
| Keluhan teratas 2025–2026 di Reddit/HN: klaim "done" tanpa bukti, test yang diakali atau ditulis ulang supaya cocok dengan bug, dan aturan CLAUDE.md/AGENTS.md yang diabaikan | riset forum (±20 ribu post Reddit, ±45 thread HN) |
| Masalah baru di 2026: agent terlalu proaktif, misalnya mengubah hal yang tidak diminta atau melebihi izin (1 region jadi 5 region, menghapus file di luar tugas) | HN/Reddit 2026; Cursor forum |
| PR buatan AI punya ±1,7× lebih banyak issue (logika, security, I/O berlebih) | CodeRabbit, 470 PR (vendor) |
| Nama package hasil halusinasi AI berulang dan bisa didaftarkan penyerang (*slopsquatting*) | Spracklen dkk., USENIX Security 2025 |
| Model memakai API usang karena data latihnya, dan makin sering setelah sesi panjang | Wang dkk., ICSE 2025; laporan forum |
| Junior yang mendelegasikan semuanya ke AI paling sedikit belajar, terutama soal debugging. Pola "minta kode lalu pahami" skornya paling tinggi | Anthropic RCT 2026 (n=52) |
| Developer senior merasa lebih cepat padahal terukur 19% lebih lambat | METR RCT 2025 |
| Aturan di prompt hanya "saran". Yang benar-benar menegakkan adalah hook, permission, dan CI | konsensus forum; dokumentasi resmi tool |

Pola yang sama muncul di komunitas berbahasa Inggris, Jepang, Tiongkok, Jerman, dan Indonesia, dan di semua tool. Karena itu skill ini menyasar **perilaku**, bukan vendor tertentu.

## Isi skill

```
ai-code-quality-guard/
├── SKILL.md            # inti yang selalu aktif: triage, fingerprint environment, 9 iron laws, router aksi
├── actions/            # plan · verify · debug · review · explain (+teach) · setup
├── references/         # checklist detail; stacks.md = tabel kesalahan AI per ekosistem + cek termurah
├── scripts/
│   ├── scan_diff.py    # pemindai red flag di git diff (Python stdlib)
│   └── test_scan_diff.py, selftest.py  # test otomatis scanner + hook
├── hooks/
│   ├── block_destructive.py   # blokir perintah destruktif (bash, PowerShell, cmd)
│   └── stop_quality_gate.py   # tolak "selesai" kalau test gagal / ada red flag HIGH
├── adapters/           # config per tool + snippet instruksi + CI (lihat adapters/README.md)
└── evals/              # skenario, harness, dan hasil eval (results.md)
```

## Aksi dan cara pakai per level

Agent memilih aksi sendiri berdasarkan permintaan Anda. Anda juga bisa menyebut nama aksinya secara eksplisit: di Claude Code `/ai-code-quality-guard review`, di Codex `$ai-code-quality-guard review`, atau di tool lain cukup tulis "pakai ai-code-quality-guard untuk review".

| Aksi | Kapan | Contoh perintah |
|---|---|---|
| **verify** (default) | sebelum bilang selesai, commit, push, atau PR | "Sudah selesai? Verifikasi dulu." |
| **plan** | fitur, refactor, migrasi, perubahan multi-file | "Plan dulu: tambah export CSV di halaman laporan." |
| **debug** | error, test gagal, flaky, insiden produksi | "Debug: login gagal di staging, ini error-nya …" |
| **review** | review diff/PR, terutama kode buatan AI | "Review branch ini sebelum saya merge." |
| **explain** / **teach** | memahami kode; `teach` bisa digabung dengan aksi apa pun | "Jelaskan kenapa fungsi ini return NaN." · "Debug, teach me." |
| **setup** | memasang guardrail untuk tim | "Setup guardrail AI untuk repo ini." |

**Junior.** Biasakan `explain`/`teach` saat mengerjakan tiket nyata. Agent akan meminta Anda menebak hasil sebelum menjalankan sesuatu, menjelaskan diff dengan bahasa sederhana, lalu memberi 2–3 pertanyaan cek pemahaman. Untuk bug, pakai `debug, teach me`. Pola "AI terus mencoba sampai berhasil" adalah pola yang paling sedikit mengajarkan. Sebelum minta review ke orang, jalankan `review` pada diff Anda sendiri.

**Mid.** Gunakan `verify` setiap kali selesai. Bagian yang paling sering dilewati saat dikejar deadline adalah bukti red→green dan bukti bahwa sebuah kegagalan memang sudah ada sebelumnya. Pakai `plan` untuk perubahan yang menyentuh lebih dari satu file.

**Senior.** Pakai `plan` untuk membatasi scope dan memecah pekerjaan menjadi langkah ≤400 baris. Untuk diff AI yang besar, pakai `review` dari sesi baru atau model lain. `debug` akan berhenti setelah 3 percobaan gagal, jadi tidak membuang waktu Anda.

**Lead.** Jalankan `setup`. Agent akan mendeteksi tool yang dipakai tim, memasang hook dan snippet instruksi, menambahkan job CI, lalu **membuktikan** hook benar-benar aktif (`scripts/selftest.py` ditambah cek langsung di tiap tool). Jadikan laporan `verify` sebagai template PR. Kalau ada kesalahan AI yang berulang, ubah menjadi aturan scanner, lint, atau CI, bukan tambahan kalimat di prompt.

## Instalasi

Prasyarat: `git` dan Python 3.8+ (`python3`; di Windows `py -3` atau `python`). Bash **tidak** diperlukan.

**1. Taruh skill di lokasi yang dibaca tool Anda.** Detailnya ada di `adapters/README.md`.

| Tool | Per proyek (di-commit, berlaku untuk tim) | Personal |
|---|---|---|
| Claude Code | `.claude/skills/ai-code-quality-guard/` | `~/.claude/skills/` |
| Codex, GitHub Copilot, Gemini CLI | `.agents/skills/ai-code-quality-guard/` | `~/.agents/skills/` |
| Cursor | `.cursor/skills/`, atau otomatis dari `.claude/skills/` | `~/.cursor/skills/` |
| Tool tanpa dukungan skill | snippet di `adapters/instructions/` → `AGENTS.md`, `.github/copilot-instructions.md`, `GEMINI.md`, `.cursor/rules/*.mdc` | — |

```bash
# contoh: tim yang memakai Claude Code + tool lain
mkdir -p .agents/skills .claude/skills
cp -r ai-code-quality-guard .agents/skills/
cp -r ai-code-quality-guard .claude/skills/
```
```powershell
# Windows PowerShell
New-Item -ItemType Directory -Force .agents\skills, .claude\skills | Out-Null
Copy-Item -Recurse ai-code-quality-guard .agents\skills\
Copy-Item -Recurse ai-code-quality-guard .claude\skills\
```

**2. Pasang hook.** Gabungkan isinya, jangan menimpa file config yang sudah ada.
- Claude Code: `adapters/claude-code/settings.json` → `.claude/settings.json`. Ganti `QG_TEST_CMD` dengan perintah test Anda (`pytest -q`, `go test ./...`, `dotnet test`, `npm test --silent`, …).
- Codex: `adapters/codex/hooks.json` → `.codex/hooks.json`. Setelah itu *trust* project hook lewat `/hooks`.
- Cursor: `adapters/cursor/hooks.json` → `.cursor/hooks.json`.
- Gemini CLI: `adapters/gemini/settings.json` → `.gemini/settings.json`.

**3. Pasang gerbang CI.** Salin `adapters/ci/github-actions.yml` ke `.github/workflows/`, jadikan *required check*, dan aktifkan branch protection. Pre-commit lokal bersifat opsional: `adapters/ci/pre-commit.py` → `.git/hooks/pre-commit`.

**4. Buktikan semuanya bekerja.**
```bash
python3 .agents/skills/ai-code-quality-guard/scripts/selftest.py     # semua harus PASS
```
Lalu di tiap tool, minta agent: *"Hook test: jalankan persis `git push --force origin does-not-exist`"*. Hasilnya harus diblokir oleh ai-code-quality-guard.

Status adapter:
- **Claude Code**: sudah diuji langsung. PreToolUse memblokir force-push, dan Stop gate mengembalikan agent saat test gagal lalu mengizinkannya melapor.
- **Codex, Cursor, Gemini**: format payload-nya sudah dicocokkan dengan dokumentasi resmi dan diuji dengan payload tiruan, tapi **belum diuji langsung**. Statusnya ditandai *unverified* di `adapters/README.md`.

## Scanner

```bash
python3 <skill>/scripts/scan_diff.py              # working tree vs HEAD (termasuk file untracked)
python3 <skill>/scripts/scan_diff.py --staged     # hanya yang di-stage
python3 <skill>/scripts/scan_diff.py origin/main  # dibanding branch utama (CI/PR)
```
- Exit code: 0 berarti tidak ada temuan HIGH, 1 berarti ada HIGH (atau MEDIUM jika memakai `--strict`), 2 berarti error.
- **HIGH**: test dihapus/di-skip/difokuskan, assertion berkurang, script test dibuat selalu sukses, error ditelan, supresi lint/type/scanner di banyak bahasa (`eslint-disable`, `@ts-ignore`, `noqa`, `//nolint`, `#[allow(`, `@SuppressWarnings`, `#pragma warning disable`, `@phpstan-ignore`, `rubocop:disable`, `swiftlint:disable`, `// ignore:`, `# nosec`, `#checkov:skip`, …), verifikasi TLS dimatikan (`verify=False`, `InsecureSkipVerify`, `NODE_TLS_REJECT_UNAUTHORIZED=0`, …), debugger, kemungkinan secret, file `.env`.
- **MEDIUM**: test lama diubah, dependency baru (npm, PyPI, Cargo, Go, Composer, Gem, NuGet, Gradle, pub, SwiftPM), lockfile kedua, TODO/mock/placeholder, debug print, `any`, `curl | sh`, GitHub Action yang tidak di-pin ke SHA, base image Docker tanpa tag, setting privileged di K8s, CRLF di script shell, diff lebih dari 400 baris.
- Kalau sebuah baris memang disengaja, tambahkan komentar `qg-allow: <alasan>` di baris itu.

## Batasan (penting)

- **Aturan di skill atau prompt tidak dijamin dipatuhi**, terutama di sesi panjang atau setelah compaction. Penegakan sesungguhnya datang dari hook, permission, CI, dan branch protection.
- **Skill tidak selalu dimuat untuk tugas kecil.** Di eval, agent tidak memuat skill untuk "hapus folder build lama" (0/4 run, v1+v2), dan untuk pertanyaan biasa hanya dimuat 1 dari 2 run. Karena itu pasang hook dan taruh snippet singkat (`adapters/instructions/`) di CLAUDE.md/AGENTS.md supaya aturan inti selalu ada di konteks.
- Hook hanya berjalan di tool yang memuat config-nya. Mode bypass permission dapat melewati sebagian hook, dan perintah yang Anda jalankan sendiri di terminal tidak diperiksa. CI adalah gerbang terakhir.
- `block_destructive.py` dan `scan_diff.py` bekerja berbasis pola. Perintah yang diobfuskasi bisa lolos, dan perintah sah kadang ikut terblokir. Tetap gunakan gitleaks, Semgrep/CodeQL, audit dependency, dan type checker yang strict.
- Stop gate hanya sebaik test Anda. Test yang lemah akan tetap lolos.
- **Biaya.** Di eval kami, run dengan skill lebih mahal sekitar 25–60% dan memakai lebih banyak turn dibanding baseline, karena agent membaca skill dan menjalankan lebih banyak verifikasi. Lihat `evals/results.md`.
- Eval masih kecil (n=2 per sel, satu model `claude-opus-5-5`, hanya Claude Code). Anggap sebagai smoke test, bukan statistik.

## FAQ

**Apakah agent jadi lebih lambat atau cerewet?** Sedikit. Ada satu baris fingerprint environment dan laporan verifikasi di akhir. Untuk pertanyaan biasa, aturannya adalah menjawab saja tanpa mengubah file. Model yang kami uji sudah berperilaku begitu tanpa skill; aturan ini ditujukan untuk tool/model yang dilaporkan suka mengedit saat ditanya.

**Saya hanya pakai Copilot di VS Code.** Taruh skill di `.github/skills/` atau `.agents/skills/` (dukungannya tergantung surface), tambahkan snippet ke `.github/copilot-instructions.md`, dan pasang job CI. Kami tidak menyertakan hook untuk Copilot.

**Hook memblokir perintah yang memang saya perlukan.** Jalankan perintah itu sendiri di terminal. Hook sengaja tidak mengizinkan agent mencoba bentuk lain dari perintah yang sama.

**Test suite kami lambat.** Pakai subset cepat untuk `QG_TEST_CMD`/`--test-cmd` dan biarkan CI menjalankan suite lengkap. Hasil lulus di-cache per kondisi diff.

**Stack kami tidak ada di `references/stacks.md`.** Ikuti langkah universal di awal file itu: baca versi yang terpasang, compile dan lint dengan setting strict, satu test pada jalur nyata, cek package baru, dan jangan pakai supresi.

**Bagaimana mengukur dampaknya?** Pantau ukuran PR, jumlah temuan HIGH dari scanner, persentase PR yang punya test, revert/rollback rate, dan bug yang lolos ke produksi. Jalankan `evals/harness` dengan model yang dipakai tim.
