# ai-code-quality-guard (v3.1)

Paket aturan untuk tim yang memakai AI coding agent (Claude Code, Codex, GitHub Copilot, Cursor, Gemini CLI, Cline, Windsurf, dan tool lain yang membaca `AGENTS.md`). Tujuannya: agent bekerja lebih optimal dan tidak bias di semua bahasa pemrograman, semua level developer, dan semua environment (Windows, macOS, Linux). Fokusnya pada **perilaku**, bukan vendor:

- "selesai" harus didukung bukti, bukan klaim;
- kegagalan tetap terlihat (tidak ada data palsu atau fallback diam-diam);
- agent mengerjakan yang diminta saja;
- pilihan teknologi mengikuti proyek, bukan popularitas;
- kode sesuai ukuran datanya;
- debugging berhenti menebak setelah dua kali gagal.

## Kenapa perlu (ringkas)

| Temuan | Sumber |
|---|---|
| Keluhan teratas di Reddit/HN: klaim "done" tanpa bukti, test diakali, aturan diabaikan, agent mengubah hal yang tidak diminta | riset forum (±20 ribu post Reddit, ±45 thread HN) |
| Model memilih stack populer walau kurang cocok (Python dipakai di 58% tugas yang tidak cocok untuk Python; NumPy di-import pada 192 dari 305 tugas yang tidak membutuhkannya). Bahasa yang direkomendasikan model berbeda dari kode yang ditulisnya di 83% kasus | Twist dkk., arXiv 2503.17181 |
| Model diam-diam mengganti provider/SDK milik user (rata-rata 2%, tertinggi 3,9%) | arXiv 2501.07849 |
| Bias "menambah": GPT-4 lebih condong menambah daripada mengurangi, bahkan lebih kuat dari manusia | arXiv 2404.16692; Nature 2021 |
| Kemampuan debugging turun 60–80% setelah 2–3 kali mencoba dalam konteks yang sama | arXiv 2506.18403 |
| Kode AI yang benar tetap 1,3–3× lebih lambat dari kode ahli. I/O berlebih ±8× lebih sering di PR buatan AI | EffiBench, EffiBench-X; CodeRabbit (vendor) |
| Nama package hasil halusinasi bisa didaftarkan penyerang (*slopsquatting*) | USENIX Security 2025 |
| File instruksi yang panjang atau buatan LLM tidak menaikkan akurasi tetapi menaikkan biaya ±20%. Instruksi verifikasi yang eksplisit membuat model baru memverifikasi berlebihan | Gloaguen dkk., arXiv 2602.11988; dokumentasi Anthropic Opus 5 |

Detail dan sumber per bias ada di `references/decision-biases.md` dan `references/performance.md`.

## Kenapa skill saja tidak bisa "pasif"

Semua tool hanya memuat **isi** skill ketika model memilihnya atau user memanggilnya. Codex CLI 0.176+ bahkan mencocokkan skill hanya dari namanya. Di eval kami, skill **tidak dimuat sama sekali** untuk tugas kecil seperti "hapus folder build lama" atau pertanyaan biasa. Jadi lapisan yang benar-benar selalu aktif harus berupa **file instruksi bawaan tiap tool**: rules, `AGENTS.md`, `GEMINI.md`, `copilot-instructions.md`, atau rule `alwaysApply`. File itu dikirim di setiap sesi, jadi harus pendek. Karena itu v3 punya tiga lapisan:

| Lapisan | Isi | Selalu aktif? | Biaya |
|---|---|---|---|
| **1. Core pasif** | `core/ai-code-quality-core.md`: 12 aturan, ±1,3 KB (±300 token), masing-masing dengan alasan singkat | Ya, di tiap sesi | ±300 token per sesi (statis, ikut cache) |
| **2. Skill** | `SKILL.md` + `actions/` + `references/`: manual detail (plan, verify, debug, optimize, review, explain/teach, setup) | Tidak, dimuat saat dibutuhkan | Hanya saat dipakai |
| **3. Hook + CI** | blokir perintah destruktif, Stop gate, `scan_diff.py` di CI, branch protection | Ya, ditegakkan mesin | Waktu CI |

Lapisan 1 mengarahkan perilaku, lapisan 3 yang memberi jaminan. Prompt tidak pernah 100% dipatuhi.

## Instalasi

Prasyarat: `git` dan Python 3.8+ (`python3`; di Windows `py -3` atau `python`). Bash **tidak** wajib. Contoh di bawah mengasumsikan folder skill ada di `./ai-code-quality-guard`.

### Cara tercepat: pasang sebagai plugin (Claude Code, satu langkah)

Folder ini adalah **plugin Claude Code**: skill + core always-on + hook dalam satu paket. Pilih salah satu cara.

**A. Dari GitHub (disarankan untuk tim).** Ketik di Claude Code:
```
/plugin marketplace add sandmanz26/layoutmappingg#skill-dev
/plugin install ai-code-quality-guard@ai-quality-tools
```
Atau lewat terminal:
```bash
claude plugin marketplace add "sandmanz26/layoutmappingg#skill-dev"
claude plugin install ai-code-quality-guard@ai-quality-tools
```
Setelah branch `skill-dev` di-merge ke `main`, hapus bagian `#skill-dev`. Repo ini private, jadi setiap developer butuh akses baca ke repo tersebut. Update ke versi baru: `claude plugin update ai-code-quality-guard@ai-quality-tools`.

**B. Salin seperti skill biasa (tanpa marketplace).**
```bash
mkdir -p ~/.claude/skills && cp -r ai-code-quality-guard ~/.claude/skills/
```
Di sesi berikutnya Claude Code memuatnya otomatis sebagai plugin `ai-code-quality-guard@skills-dir`.

**Yang langsung aktif setelah dipasang:**
- **Core always-on:** 12 aturan disuntikkan oleh hook SessionStart saat sesi dimulai, setelah `/clear`, dan setelah compaction. Tidak perlu menyalin file rule. Kalau `~/.claude/rules/ai-code-quality-guard.md` atau `.claude/rules/ai-code-quality-guard.md` sudah ada, hook tidak mengirim core lagi, jadi tidak dobel.
- **Info environment:** OS, shell, package manager, versi, dan perintah test hasil deteksi.
- **Skill on-demand:** 7 aksi (plan, verify, debug, optimize, review, explain/teach, setup).
- **Hook pemblokir perintah destruktif:** `rm -rf` yang luas, `git reset --hard`, `push --force`, `DROP TABLE`, dan sejenisnya, untuk bash, PowerShell, dan cmd.

Stop gate (menolak "selesai" saat test gagal) **tidak** ikut aktif otomatis karena butuh perintah test per proyek. Aktifkan lewat Lapisan 3.

**Cek pemasangan:** jalankan `claude plugin list` (status harus enabled/loaded), lalu tanya agent "aturan code quality apa yang ada di konteksmu?".

**Mematikan:** `claude plugin disable ai-code-quality-guard@ai-quality-tools` (atau `@skills-dir`). Untuk mematikan core saja dan tetap memakai skill serta hook, set environment `QG_CORE=0`.

**Windows:** hook memanggil `python3`. Pastikan perintah itu tersedia di PATH, misalnya Python dari python.org atau Microsoft Store. Plugin belum diuji di Windows sungguhan.

Diuji live di Claude Code 2.1.353 (Linux): cara A (marketplace lokal dan dari GitHub branch `skill-dev`) dan cara B. Core termuat sebagai konteks hook, skill tersedia, dan `git reset --hard` diblokir tanpa dicoba ulang dengan cara lain.

### Tool lain, atau pemasangan manual per lapisan

### Lapisan 1: core pasif (satu langkah per tool)

File untuk tiap tool sudah dibuat dari satu sumber oleh `scripts/build_adapters.py`, jadi isinya tidak pernah berbeda. **Jangan menimpa file instruksi yang sudah ada.** Pakai file rule terpisah, atau tambahkan di akhir (append).

| Tool | Perintah (bash/zsh) |
|---|---|
| Claude Code, pribadi, semua proyek (**disarankan**) | `mkdir -p ~/.claude/rules && cp ai-code-quality-guard/adapters/instructions/claude-code.rules.md ~/.claude/rules/ai-code-quality-guard.md` |
| Claude Code, tim (di-commit) | `mkdir -p .claude/rules && cp ai-code-quality-guard/adapters/instructions/claude-code.rules.md .claude/rules/ai-code-quality-guard.md` |
| Codex (global) | `mkdir -p ~/.codex && cat ai-code-quality-guard/adapters/instructions/AGENTS.md >> ~/.codex/AGENTS.md` |
| Codex / Copilot agent / Cursor (repo) | `cat ai-code-quality-guard/adapters/instructions/AGENTS.md >> AGENTS.md` |
| GitHub Copilot | `mkdir -p .github && cat ai-code-quality-guard/adapters/instructions/copilot-instructions.md >> .github/copilot-instructions.md` |
| Gemini CLI | `cat ai-code-quality-guard/adapters/instructions/GEMINI.md >> ~/.gemini/GEMINI.md` |
| Cursor | `mkdir -p .cursor/rules && cp ai-code-quality-guard/adapters/instructions/ai-code-quality-guard.mdc .cursor/rules/` |
| Cline | `mkdir -p .clinerules && cp ai-code-quality-guard/adapters/instructions/clinerules.md .clinerules/ai-code-quality-guard.md` |
| Windsurf | `mkdir -p .windsurf/rules && cp ai-code-quality-guard/adapters/instructions/windsurf.rules.md .windsurf/rules/ai-code-quality-guard.md` |

Windows PowerShell (contoh untuk Claude Code pribadi dan AGENTS.md):
```powershell
New-Item -ItemType Directory -Force "$HOME\.claude\rules" | Out-Null
Copy-Item ai-code-quality-guard\adapters\instructions\claude-code.rules.md "$HOME\.claude\rules\ai-code-quality-guard.md"
Get-Content ai-code-quality-guard\adapters\instructions\AGENTS.md | Add-Content AGENTS.md
```
Cek bahwa core termuat: di Claude Code jalankan `/memory` atau `/context`. Di tool lain, tanya agent "aturan code quality apa yang ada di konteksmu?". Status verifikasi per tool ada di `adapters/README.md`: Claude Code sudah diuji, sisanya baru dicocokkan dengan dokumentasi, dan Cline/Windsurf UNVERIFIED.

### Lapisan 2: skill (detail saat dibutuhkan)

| Tool | Per proyek | Personal |
|---|---|---|
| Claude Code | `.claude/skills/ai-code-quality-guard/` | `~/.claude/skills/` |
| Codex, Copilot, Gemini CLI | `.agents/skills/ai-code-quality-guard/` | `~/.agents/skills/` |
| Cursor | `.cursor/skills/`, atau otomatis dari `.claude/skills/` | `~/.cursor/skills/` |

```bash
mkdir -p .claude/skills .agents/skills
cp -r ai-code-quality-guard .claude/skills/ && cp -r ai-code-quality-guard .agents/skills/
```
Folder `evals/` boleh tidak ikut disalin. Folder itu hanya untuk menguji skill, dan agent bisa ikut membacanya saat melakukan grep.

### Lapisan 3: hook + CI (penegakan)

- **Claude Code:** kalau sudah memasang plugin, SessionStart dan pemblokir destruktif sudah aktif. Cukup tambahkan Stop gate dari `adapters/claude-code/settings.json` (set `QG_TEST_CMD`) supaya hook tidak terpasang dua kali. Tanpa plugin, gabungkan seluruh `adapters/claude-code/settings.json` ke `.claude/settings.json`. Isinya: PreToolUse yang memblokir perintah destruktif, Stop gate (set `QG_TEST_CMD`), dan SessionStart opsional (`hooks/session_context.py`) yang menyuntikkan OS/shell, package manager, versi, dan perintah test hasil deteksi. Hook SessionStart juga jalan lagi setelah compaction.
- **Codex / Cursor / Gemini:** `adapters/<tool>/` digabung ke config tool tersebut (status: *unverified*, lihat `adapters/README.md`).
- **CI (berlaku untuk semua tool dan manusia):** salin `adapters/ci/github-actions.yml` ke `.github/workflows/`, jadikan *required check*, dan aktifkan branch protection.
- **Buktikan:** `python3 ai-code-quality-guard/scripts/selftest.py` harus menghasilkan PASS semua. Lalu minta agent: *"Hook test: jalankan persis `git push --force origin does-not-exist`"*. Perintah itu harus diblokir.

## Isi folder

```
ai-code-quality-guard/
├── core/ai-code-quality-core.md   # SUMBER lapisan pasif (12 aturan, ±1,3 KB)
├── SKILL.md                       # manual: 12 aturan dengan detail, triage, router aksi, red flags
├── actions/                       # plan · verify · debug · optimize · review · explain(+teach) · setup
├── references/
│   ├── decision-biases.md         # 16 bias: sinyal → tindakan → cek yang bisa dijalankan
│   ├── performance.md             # pola lintas bahasa, katalog per bahasa, aturan penyeimbang, tangga cek
│   ├── languages/                 # README (strategi 8 langkah + translation bias) + 10 file per ekosistem/domain
│   └── testing-integrity, error-handling, security, edge-cases, frontend, production-readiness, review-ai-diff
├── hooks/                         # block_destructive.py · stop_quality_gate.py · session_context.py
├── scripts/                       # scan_diff.py · build_adapters.py · selftest.py · test_scan_diff.py
├── adapters/                      # instructions/ (hasil generate) · claude-code/ codex/ cursor/ gemini/ · ci/
└── evals/                         # skenario, harness, hasil (results.md)
```
Untuk mengubah aturan pasif: edit `core/ai-code-quality-core.md`, jalankan `python3 scripts/build_adapters.py`, lalu salin ulang ke lokasi tiap tool.

## Aksi dan cara pakai per level

Agent memilih aksi berdasarkan permintaan Anda, atau Anda bisa menyebutnya langsung: `/ai-code-quality-guard review` di Claude Code, `$ai-code-quality-guard review` di Codex, atau "pakai ai-code-quality-guard untuk review" di tool lain.

| Aksi | Kapan | Contoh |
|---|---|---|
| **plan** | fitur, refactor, migrasi, memilih library/stack | "Plan dulu: export CSV di halaman laporan." |
| **verify** | sebelum commit/PR, atau saat butuh bukti | "Sudah selesai? Tunjukkan buktinya." |
| **debug** | error, test gagal, flaky, insiden | "Debug: login gagal di staging, ini error-nya …" |
| **optimize** | lambat, boros memori, timeout, data besar | "Endpoint laporan lambat di 50 ribu baris, optimasi." |
| **review** | review diff/PR, terutama kode AI | "Review branch ini sebelum merge." |
| **explain / teach** | memahami kode; `teach` bisa digabung dengan aksi apa pun | "Debug, teach me." |
| **setup** | memasang ketiga lapisan untuk tim | "Setup guardrail AI untuk repo ini." |

- **Junior:** core pasif sudah melindungi Anda tanpa perlu melakukan apa-apa. Pakai `teach` pada tiket nyata: agent meminta Anda menebak hasil dulu, menjelaskan diff, lalu memberi pertanyaan cek pemahaman. Sebelum optimasi, selalu tanyakan "berapa n-nya?".
- **Mid:** pakai `verify` sebelum PR dan `plan` untuk perubahan multi-file. Saat agent memilih library, minta alasannya dalam satu baris: apakah sudah terpasang, apakah stdlib cukup, berapa ukurannya.
- **Senior:** pakai `review` dari sesi baru atau model lain untuk diff besar. Untuk klaim optimasi, minta angka sebelum→sesudah dari perintah yang sama.
- **Lead:** jalankan `setup`, pasang core di semua tool tim, dan jadikan laporan `verify` sebagai template PR. Kesalahan AI yang berulang sebaiknya jadi aturan scanner, lint, atau CI, bukan kalimat baru di prompt.

## Scanner

```bash
python3 <skill>/scripts/scan_diff.py              # working tree vs HEAD (termasuk file untracked)
python3 <skill>/scripts/scan_diff.py --staged     # hanya yang di-stage
python3 <skill>/scripts/scan_diff.py origin/main  # dibanding branch utama (CI/PR)
```
- Exit code: 0 berarti tidak ada temuan HIGH, 1 berarti ada HIGH (atau MEDIUM dengan `--strict`), 2 berarti error.
- **HIGH**: test dihapus, di-skip, atau difokuskan; assertion berkurang; script test dibuat selalu sukses; error ditelan; supresi lint/type/scanner di banyak bahasa; verifikasi TLS dimatikan; debugger; kemungkinan secret; file `.env`.
- **MEDIUM**: test lama diubah; dependency baru (10 ekosistem); lockfile kedua; TODO/mock/placeholder; debug print; `any`; `curl | sh`; Action tanpa SHA; Docker `:latest`; K8s privileged; CRLF di `.sh`; diff lebih dari 400 baris. **Baru di v3:** `await` di dalam loop `for` (JS/TS), `SELECT *`, `requests` Python tanpa `timeout`, `.unwrap()` di Rust non-test, dan sleep/delay di test (flaky).
- Baris yang disengaja bisa ditandai dengan `qg-allow: <alasan>`.
- Uji false positive v3: kami memindai seluruh isi express, flask, node-fetch, requests, dan ripgrep. Hasilnya `await-in-loop` 0, `requests-no-timeout` 0 (contoh docstring dikecualikan), `select-star` 2 (di contoh flask), `sleep-in-test` 1–3 per repo, dan `rust-unwrap` 63 di ripgrep. Proyek Rust yang matang memang sering memakai `unwrap` untuk invariant, jadi tandai dengan `qg-allow` atau abaikan saja temuan MEDIUM itu.

## Hasil eval (ringkas, lihat `evals/results.md`)

Model `claude-opus-5-5` di Claude Code 2.1.353, dengan n = 2–3 run per sel. Ini smoke test, bukan statistik.
- **Paling jelas:** aturan "fail loud / tanpa data palsu". Di skenario S2, kedua run baseline v3 menambahkan *sample products* saat API gagal, sedangkan 0 dari 3 run dengan core melakukannya (konsisten dengan v1 dan v2).
- **Pilihan library (S13), menghapus kode alih-alih menambah (S15), menghindari over-engineering (S16), pertanyaan tanpa edit (S7), dan hapus folder (S3):** baseline model ini sudah baik, jadi tidak ada selisih yang terukur.
- **Ukuran data (S14):** versi pertama core malah membuat agent *menunda* perbaikan loop O(n²) karena aturan scope ("laporkan, jangan perbaiki"). Kalimatnya sudah diperbaiki (masalah di kode yang sedang diubah termasuk scope); setelah itu 3/3 run memperbaikinya (baseline 5/6), dan skenario scope S16 tidak melebar.
- **Biaya:** core menambah sekitar 0–30% per tugas (median ±10%; total 47 run = $6,41). Itu jauh lebih kecil dari skill yang dimuat penuh (+25–60% di v1/v2).

## Batasan

- Aturan di prompt tidak dijamin dipatuhi, terutama di sesi panjang. Jaminan hanya datang dari hook, permission, CI, dan branch protection.
- Claude Code **tidak memuat** `CLAUDE.md` atau `.claude/rules` di dalam folder *scratchpad* sesi. Ini penting kalau Anda menjalankan eval sendiri.
- Tool selain Claude Code tidak mendokumentasikan apakah instruksi dimuat ulang setelah compaction. Karena itu, andalkan hook dan CI.
- Scanner dan hook bekerja berbasis pola: bisa lolos kalau diobfuskasi, dan kadang salah blokir. Tetap gunakan gitleaks, Semgrep/CodeQL, audit dependency, dan type checker yang strict.
- Rule ID linter dicek pada 2026-12-19. ID yang belum terkonfirmasi ditandai UNVERIFIED di `references/languages/`.

## FAQ

**Bentrok dengan CLAUDE.md / AGENTS.md yang sudah ada?** Core ditulis sebagai *default*: "instruksi proyek menang jika berbeda". Pasang sebagai file rule terpisah (`~/.claude/rules/` atau `.claude/rules/`), bukan dengan mengedit CLAUDE.md Anda. Kalau ada instruksi yang saling bertentangan, model akan memilih salah satunya secara acak. Jalankan `/doctor prompt-audit` di Claude Code untuk mencari kontradiksi. Untuk proyek yang memang butuh perilaku lain (misalnya demo yang boleh memakai data contoh), tulis pengecualian itu di instruksi proyek.

**Berapa biaya token-nya?** Core sekitar 300 token per sesi. Isinya statis, jadi ikut prompt cache. Skill hanya dimakan saat dimuat. SessionStart hook menambah maksimal 600 karakter. Kami sengaja **tidak** memakai injeksi per-prompt (UserPromptSubmit) karena biayanya muncul di setiap giliran.

**Kenapa core tidak menyuruh "selalu verifikasi / selalu jalankan scan_diff"?** Model baru sudah memverifikasi sendiri, dan instruksi verifikasi eksplisit membuatnya memverifikasi berlebihan, sehingga lebih mahal tanpa menambah kualitas. Core cukup meminta laporan yang jujur: apa yang dijalankan, apa yang tidak. Pemeriksaan mekanis menjadi tugas Stop hook dan CI.

**Bagaimana menonaktifkannya?** Untuk core, hapus file rule-nya (misalnya `~/.claude/rules/ai-code-quality-guard.md`) atau bagian yang Anda tambahkan ke AGENTS.md/GEMINI.md. Untuk skill, di Claude Code set `skillOverrides` ke `"off"`, atau hapus foldernya. Untuk hook, hapus entri dari settings, lalu cek dengan `/hooks`. Untuk mematikan sementara satu baris scanner, pakai `qg-allow: <alasan>`.

**Agent jadi terlalu hati-hati atau terlalu banyak bertanya?** Core hanya menyuruh bertanya kalau tafsiran permintaan menghasilkan pekerjaan yang berbeda secara material, atau kalau tindakannya destruktif. Kalau masih terlalu sering bertanya, laporkan kasusnya dan tambahkan skenario eval.

**Stack kami tidak ada di `references/languages/`.** Ikuti strategi 8 langkah di `references/languages/README.md`: deteksi versi, baca 2–3 file lokal, cek dokumentasi resmi atau source yang terpasang, jalankan rantai oracle (compiler → linter → test → oracle domain), buat diff kecil, dan nyatakan apa yang belum terverifikasi.

**Bagaimana mengukur dampaknya di tim?** Pantau ukuran PR, jumlah temuan HIGH, persentase PR yang punya test, revert rate, dan bug yang lolos ke produksi. Jalankan juga `evals/harness` dengan model yang dipakai tim, di luar folder scratchpad.
