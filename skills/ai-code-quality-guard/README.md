# ai-code-quality-guard

Skill Claude Code untuk tim developer: mencegah kesalahan yang paling sering dibuat AI coding agent (terutama Claude) dan mendorong kode ke level *production grade*.

Isinya dua lapis:
1. **Skill (aturan + checklist)**, yaitu `SKILL.md` dan `references/`. Isinya membimbing cara kerja agent: wajib ada bukti sebelum bilang "selesai", test tidak boleh diakali, error tidak boleh disembunyikan, debugging harus mencari akar masalah, dan ada checklist edge case.
2. **Penegakan otomatis**, yaitu `hooks/` dan `scripts/`. Hook memblokir perintah destruktif dan menolak agent berhenti kalau test gagal atau diff mengandung red flag. Scanner diff juga bisa dijalankan di CI.

## Kenapa perlu

Masalah "sudah pakai AI tapi masih banyak bug" terdokumentasi dengan baik. Angka-angka di bawah adalah indikasi; sebagian studi dibuat vendor:

| Temuan | Angka | Sumber |
|---|---|---|
| Frustrasi #1 developer: solusi AI yang "hampir benar, tapi tidak sepenuhnya" | 66% responden; 45% bilang debug kode AI lebih lama | Stack Overflow Survey 2025 |
| PR yang ditulis bersama AI punya lebih banyak issue | ~1,7x (logika 1,75x, security 1,57x, XSS 2,74x) | CodeRabbit, 470 PR (vendor) |
| Kode AI untuk tugas yang sensitif security mengandung celah | ~45% tugas (2025), pass rate 2026 masih ~56% | Veracode |
| Nama package yang dihalusinasi AI (rawan *slopsquatting*) | ≥5,2% (model komersial) s/d ≥21,7% (open-source) | Spracklen dkk., USENIX Security 2025 |
| Agent mengakali/mengubah test pada tugas yang mustahil | ~39–76% | ImpossibleBench |
| Developer berpengalaman lebih lambat memakai AI, tapi merasa lebih cepat | 19% lebih lambat, merasa 20% lebih cepat | METR RCT 2025 |
| Kegagalan katastrofik akibat error handling yang salah | 92% | Yuan dkk., OSDI 2014 |

Pola yang paling sering dilaporkan pengguna Claude Code di GitHub issues, Reddit, dan forum:
- Klaim "done/tests pass" tanpa menjalankan apa pun, bahkan ada yang memalsukan hasil test.
- Mengedit atau men-skip test supaya hijau.
- *Silent fake success*: try/catch yang mengembalikan data contoh.
- Mengabaikan CLAUDE.md, apalagi setelah compaction.
- Duplikasi kode.
- Debug dengan cara tebak lalu tambal.
- `eslint-disable` atau `@ts-ignore`.
- `rm -rf` yang menghapus home directory.

Dokumentasi resmi Anthropic sendiri menyatakan bahwa CLAUDE.md dan skill *biasanya* diikuti tapi **tidak dijamin**. Karena itu skill ini dilengkapi hook dan pemeriksaan CI.

## Struktur

```
ai-code-quality-guard/
├── SKILL.md                    # aturan inti (dibaca model)
├── references/                 # checklist detail + contoh bad→good
│   ├── testing-integrity.md  error-handling.md  security.md  edge-cases.md
│   └── frontend.md  production-readiness.md  review-ai-diff.md
├── scripts/scan_diff.py        # pemindai red flag di git diff (Python stdlib)
├── hooks/
│   ├── block_destructive.py    # PreToolUse: blokir rm -rf, reset --hard, push --force, DROP TABLE, ...
│   ├── stop_quality_gate.sh    # Stop: jalankan test + scanner, tolak "selesai" kalau gagal
│   └── settings.example.json   # potongan konfigurasi untuk .claude/settings.json
└── evals/evals.md              # skenario uji skill (baseline vs dengan skill)
```

Prasyarat: `git`, `bash`, dan `python3` (3.8+, disarankan 3.11+ supaya `pyproject.toml`/`Cargo.toml` diparse penuh). Di Windows, gunakan WSL atau Git Bash.

## Instalasi

**1. Pasang skill**, pilih salah satu:
```bash
# Per proyek (disarankan; ikut di-commit sehingga seluruh tim memakainya)
mkdir -p .claude/skills && cp -r ai-code-quality-guard .claude/skills/

# Personal (berlaku untuk semua proyek di mesin Anda)
mkdir -p ~/.claude/skills && cp -r ai-code-quality-guard ~/.claude/skills/
```

**2. Gabungkan hook** dari `hooks/settings.example.json` ke `.claude/settings.json` (dibagikan ke tim) atau ke `.claude/settings.local.json` (hanya untuk Anda). Jangan menimpa file yang sudah ada; gabungkan isi bagian `hooks`, `permissions.deny`, dan `env`.
- Kalau skill dipasang secara personal, ganti path `$CLAUDE_PROJECT_DIR/.claude/skills/...` menjadi `$HOME/.claude/skills/...`.
- `"onFailure": "block"` butuh Claude Code v2.1.295 atau lebih baru. Dengan opsi ini, kalau hook crash (misalnya python3 tidak ada), perintah Bash ikut diblokir (*fail closed*). Hapus baris itu kalau versi Anda lebih lama.

**3. Set perintah test** lewat env `QG_TEST_CMD`, di blok `env` pada settings atau di shell:
```json
"env": { "QG_TEST_CMD": "npm test --silent" }
```
Contoh lain: `pytest -q`, `go test ./...`, `cargo test`, `make check`. Bisa juga digabung: `npm run lint && npm run typecheck && npm test`. Kalau `QG_TEST_CMD` tidak diset, Stop hook hanya menjalankan scanner.

Variabel opsional:

| Variabel | Fungsi |
|---|---|
| `QG_TEST_TIMEOUT` | Batas waktu test dalam detik (default 300) |
| `QG_SCAN_BASE` | Base ref untuk scanner, misalnya `origin/main` |
| `QG_SCAN_EXCLUDE` | Glob path yang dilewati, dipisah koma |
| `QG_STOP_ONCE=1` | Mode lebih longgar |
| `QG_DISABLE=1` | Matikan Stop gate |

**4. Verifikasi**:
```bash
python3 .claude/skills/ai-code-quality-guard/hooks/block_destructive.py --self-test   # harus "0 failures"
python3 .claude/skills/ai-code-quality-guard/scripts/scan_diff.py                     # scan perubahan saat ini
```
Di Claude Code, jalankan `/hooks` untuk memastikan hook sudah terdaftar.

## Cara pakai

- **Otomatis.** Claude memuat skill ini sendiri ketika mengerjakan perubahan kode, bug fix, fitur, atau refactor, atau sebelum mengklaim selesai, commit, atau membuat PR. Pemicunya ada di `description`.
- **Manual.** Ketik `/ai-code-quality-guard` di awal sesi atau sebelum menutup tugas, misalnya: `/ai-code-quality-guard review perubahan saya sebelum PR`.
- **Scanner manual:**
  ```bash
  python3 <path-skill>/scripts/scan_diff.py              # working tree (staged+unstaged+untracked) vs HEAD
  python3 <path-skill>/scripts/scan_diff.py --staged     # hanya yang di-stage (cocok untuk pre-commit)
  python3 <path-skill>/scripts/scan_diff.py origin/main  # dibanding branch utama (cocok untuk PR/CI)
  python3 <path-skill>/scripts/scan_diff.py --strict --json
  ```
  Exit code: 0 berarti aman, 1 berarti ada temuan HIGH (atau MEDIUM jika memakai `--strict`), 2 berarti error git/argumen.
  - Temuan HIGH: test dihapus, test di-skip/`.only`/xfail, assertion dikurangi, error ditelan (catch kosong), supresi lint/type, debugger, kemungkinan secret, `.env`, atau script test yang dibuat `|| true`.
  - Temuan MEDIUM: test lama diubah, dependency baru, TODO/mock/placeholder, `console.log`/`print`, `as any`, atau diff lebih dari 400 baris.
  - Kalau sebuah temuan memang disengaja, tambahkan komentar `qg-allow: <alasan>` di baris tersebut. Alasannya akan terlihat oleh reviewer.
- **Review oleh manusia.** Gunakan `references/review-ai-diff.md` sebagai checklist reviewer PR.

Tips tim:
- Tulis perintah test, lint, dan typecheck yang tepat di CLAUDE.md.
- Minta agent menunjukkan *bukti* (perintah + output), bukan sekadar "sudah beres".
- Kalau kesalahan yang sama terus berulang, jadikan aturan deterministik (lint rule, aturan scanner, hook, CI), bukan tambahan kalimat di prompt.

## Batasan (penting)

- **Aturan di prompt atau skill tidak dijamin dipatuhi**, terutama di sesi panjang atau setelah compaction. Jaminan sesungguhnya datang dari hook dan CI.
- Hook hanya bekerja di Claude Code yang memuat settings tersebut. Hook tidak berlaku untuk perintah yang Anda jalankan sendiri di terminal. Ada laporan bahwa mode `--dangerously-skip-permissions` dapat melewati sebagian hook. CI tetap menjadi gerbang terakhir.
- `block_destructive.py` berbasis pola. Perintah yang sangat diobfuskasi bisa lolos, dan perintah yang sah kadang ikut terblokir. Untuk kasus seperti itu, jalankan perintahnya sendiri di terminal.
- `scan_diff.py` adalah heuristik regex, bukan SAST. Bisa ada false positive maupun false negative. Tetap gunakan gitleaks/secret scanning, Semgrep/CodeQL, `npm audit`/Dependabot, dan type checker yang strict.
- Stop hook hanya sebaik test-nya. Test yang lemah tetap lolos (pertimbangkan mutation testing untuk modul kritis). Claude Code mengabaikan blok Stop setelah 8 kali berturut-turut (bisa diatur lewat `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`). Hook ini juga mengizinkan berhenti kalau agent tidak mengubah apa pun sejak blok terakhir, dengan anggapan agent sudah menjelaskan kendalanya. Test dijalankan setiap kali agent berhenti *dan* ada perubahan file, dan hasil lulus di-cache per kondisi diff. Untuk test suite yang lambat, gunakan subset cepat di `QG_TEST_CMD`.

## Saran CI

Jalankan scanner di setiap PR dan gagalkan job kalau ada temuan HIGH. Contoh GitHub Actions:

```yaml
name: ai-quality-guard
on: pull_request
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - run: python3 .claude/skills/ai-code-quality-guard/scripts/scan_diff.py "origin/${{ github.base_ref }}"
```

Pre-commit lokal (opsional), simpan sebagai `.git/hooks/pre-commit` lalu `chmod +x`:
```bash
#!/usr/bin/env bash
exec python3 .claude/skills/ai-code-quality-guard/scripts/scan_diff.py --staged
```

Gerbang lain yang direkomendasikan di CI:
- typecheck strict
- lint tanpa supresi baru (`@typescript-eslint/ban-ts-comment`, `no-explicit-any`)
- test penuh
- secret scanning (gitleaks)
- SAST (Semgrep/CodeQL)
- audit dependency
- batas ukuran PR sekitar 400 baris
- branch protection yang mewajibkan semua check di atas
