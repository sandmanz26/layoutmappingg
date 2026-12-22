# Analisa improvement ai-code-quality-guard v4.0.1

Tanggal: 22 Desember 2026. Laporan ini menggabungkan tiga audit read-only yang catatan lengkapnya ada di `research_notes/Analisa improvement plugin/`:
- `code_hooks_audit.md`: audit kode dan hook, 21 temuan.
- `content_ux_audit.md`: audit isi dan pengalaman pengguna, 20 temuan.
- `evidence_strategy_audit.md`: audit bukti dan strategi, berisi roadmap.

## Ringkasan

Plugin ini bekerja, tetapi nilainya terpusat di bagian yang kecil.

**Bukti efek.** Satu-satunya efek yang kuat secara statistik adalah aturan "tanpa data palsu atau fallback diam-diam". Hasilnya 0/13 run plugin, dibanding 7/7 run baseline dan semua run pesaing (Fisher p ≈ 1,3×10⁻⁵).

**Aturan core lainnya.** Dari 14 baris core:
- 8 tidak punya ruang perbaikan di Opus 5.5, karena model sudah benar tanpa aturan itu.
- 2 belum diukur.
- 3 hanya unggul pada cek yang mengikuti konvensi kita sendiri.

**Lapisan skill.** Lapisan skill sekitar 40 ribu token, dengan 8 aksi dan referensi. Skill ini tidak pernah dipanggil model dalam 39 run headless.

**Guard destruktif punya dua masalah nyata:**
- Masih memblokir teks di dalam data. Misalnya `echo 'git reset --hard' >> notes.md`, `grep 'DROP TABLE'`, dan heredoc: 13 dari 15 perintah aman di probe ikut diblokir.
- Bisa diakali lewat lonjakan waktu regex. Sekitar 1.000 baris yang memuat `find` sudah butuh 15,8 detik, melewati batas hook 10 detik.

Prioritas improvement karena itu adalah **perbaiki dan ukur sebelum menambah**:
1. Perbaiki guard dan jebakan instalasi.
2. Koreksi klaim yang berlebihan.
3. Kecilkan core ke bagian yang terbukti.
4. Jadikan skill dipanggil manual lewat slash command.
5. Jalankan eval yang lebih kredibel sebelum menambah fitur.

## Temuan prioritas tinggi

| # | Temuan | Bukti | Usulan perbaikan | Usaha |
|---|---|---|---|---|
| 1 | Guard bisa diakali lewat lonjakan waktu regex: perintah panjang dengan banyak baris `find` membuat regex `find -delete` melewati timeout 10 detik, dan perintahnya kemungkinan lolos | `hooks/block_destructive.py:60` dengan flag `re.S\|re.M` di :205. 1.000 baris = 15,8 detik, 20.000 baris = 40 detik | Batasi pencocokan per segmen perintah, tolak (fail-closed) input yang sangat panjang, dan tambahkan tes performa | Kecil |
| 2 | Guard memblokir teks di dalam data: string bertanda kutip, heredoc, pesan commit, opsi `--grep` | 13/15 perintah aman diblokir di probe. Hook juga memblokir dua agen audit dan koordinator | Cocokkan pola hanya di posisi perintah yang dieksekusi. Bongkar `bash -c`/`eval` secara eksplisit, jangan memindai semua teks | Sedang |
| 3 | Jebakan update: core dari plugin dilewati kalau `~/.claude/rules/ai-code-quality-guard.md` ada, apa pun versinya | `hooks/session_context.py:514-516`. Container ini sendiri memakai salinan lama | Cek versi atau hash file rule. Beri peringatan di konteks kalau versinya berbeda, dan beri peringatan juga kalau file core hilang | Kecil |
| 4 | Hook diam-diam mati di Windows: `hooks.json` memanggil `python3`, yang tidak tersedia di instalasi Python klasik | `hooks/hooks.json`. Adapter Codex sudah punya fallback `py -3`, plugin belum | Pakai launcher kecil yang mencoba `python3`, `python`, lalu `py -3`. Dokumentasikan, dan uji live di Windows | Kecil–sedang |
| 5 | Adapter CI membandingkan dengan ujung branch dasar, bukan merge-base, sehingga test yang masuk ke main setelah branch dibuat terbaca sebagai `test-deleted` (HIGH) | `adapters/ci/github-actions.yml:20`, sudah direproduksi | Pakai `git merge-base` atau `origin/main...HEAD` | Kecil |
| 6 | Klaim yang berlebihan atau basi di README dan results | S17 masih disebut "manfaat paling jelas", padahal rubrik netral menunjukkan seri 15/15. "Semua bahasa" hanya diuji dengan fixture Node. Nama slash command di README salah. FAQ bertentangan dengan core soal verifikasi. Angka token tidak konsisten (300/450/500, terukur sekitar 535). "14 aturan" padahal 13 aturan + 1 penunjuk | Beri label bukti per aturan (terukur / tanpa ruang / belum diukur), tambahkan changelog, dan perbaiki teksnya | Kecil |

## Temuan prioritas sedang

**Core**
- **Kalimat berisiko membuat agen bertanya alih-alih bekerja,** pola yang sama dengan kegagalan aturan Karpathy:
  - "minta persetujuan sebelum delete" tanpa batas lingkup;
  - "revert" tanpa "edit spekulatifmu sendiri", sehingga bisa membatalkan pekerjaan pengguna;
  - SKILL.md "ambigu atau berisiko → tanya lalu berhenti", yang lebih luas dari core.
- **Baris handoff di core** membuat agen menulis file ke repo tanpa diminta. Bagian "atau sebelum compaction" juga tidak bisa dieksekusi agen.
- **Core sudah memakai 2.031 dari batas 2.048 byte,** jadi setiap tambahan harus mengorbankan baris lain.

**Hook dan pemindai**
- **Celah guard:** `git -C dir reset --hard`, `git clean --force`, `git checkout -f`, `git push origin :main`, `rm -rf .git`, `eval '…'`, `--no-verify`, dan substitusi `$(...)` di dalam pesan commit yang ikut dikosongkan oleh penghapus pesan commit.
- **`session_context.py`:**
  - Melaporkan "shell unknown" karena hanya membaca `SHELL`.
  - Crash kalau tipe field di `package.json` tidak sesuai dugaan, sehingga core ikut hilang.
  - Menyuntikkan catatan handoff apa adanya, dan mengikuti symlink. Ini jalur prompt injection dari repo yang tidak tepercaya.
- **`scan_diff`:**
  - False positive HIGH untuk `.skip(` di Rust/Java, `pending(`, dan `prettier-ignore`.
  - Hasil HIGH bisa dibungkam dengan `qg-allow`, dan footer stop gate justru menyarankan agen menambahkannya.
  - File bernama non-ASCII tidak pernah dipindai.
  - Secret yang terdeteksi dicetak utuh ke output.
  - Satu `git grep` dijalankan per export yang dihapus. 500 nama di repo 20 ribu file butuh 45,9 detik.

**Packaging dan dokumentasi**
- Tidak ada LICENSE, yang ditolak plugin directory.
- `evals/` ikut terpasang ke pengguna (93 KB, 21% plugin), dan pernah dibaca agen.
- README sangat panjang: 28,5 KB, dan perintah pasang pertama baru muncul di baris 51. Belum ada bagian uninstall, troubleshooting, changelog, maupun perintah PowerShell untuk sebagian besar baris instalasi.
- Klaim adapter perlu diluruskan:
  - Codex hooks ditandai "sudah dicek dengan dokumentasi" padahal dokumentasinya tidak ditemukan.
  - Gemini CLI sudah digantikan Antigravity.
  - Cursor bisa memuat core dua kali (AGENTS.md dan `.mdc`).

## Roadmap

### Sekarang (rilis 4.1)

**Guard**
1. Cocokkan pola di posisi perintah saja, termasuk penanganan heredoc dan string bertanda kutip.
2. Batasi waktu dan panjang input, dengan tes performa.
3. Tambahkan bentuk yang lolos: `git -C`, `--force`, `:branch`, `.git`, `eval`, dan `--no-verify`.

**Instalasi**
4. Launcher Python lintas OS.
5. Cek versi rule file dan peringatan kalau core hilang.
6. `session_context` tahan input aneh dan bisa mendeteksi shell dengan benar.

**Keamanan dan CI**
7. Bingkai catatan handoff sebagai data, bukan instruksi. Jangan ikuti symlink, dan batasi ukurannya.
8. CI memakai merge-base.
9. Sembunyikan secret di output `scan_diff`, dan jangan sarankan `qg-allow` di stop gate.

**Teks, kemasan, dan proses**
10. Koreksi semua klaim, beri label bukti per aturan, dan tambahkan changelog.
11. Tambahkan LICENSE (pilih lisensinya) dan pindahkan `evals/` keluar dari folder plugin.
12. Perbaiki kalimat core yang berisiko membuat agen bertanya, lalu uji ulang dengan S14 dan S19 sebagai regresi.
13. Tambahkan cek ukuran core dan deskripsi skill di CI.

### Berikutnya

**Eval dan pemangkasan**
1. **Eval tier 1** (sekitar 620 run, sekitar $87–128):
   - Saring ruang perbaikan dengan 15 skenario, termasuk port Python, Go, dan Java, di 3 model.
   - Jalankan A/B konfirmasi dengan core penuh versus core ramping, 2 model, n = 10.
   - Uji pemicuan skill.
2. **Pangkas core berdasarkan hasil.** Sebuah aturan bertahan di core hanya kalau terbukti memberi peningkatan di minimal satu model yang didukung, atau kalau ia penangkal dokumenter untuk aturan lain. Sisanya pindah ke SKILL.md.

**Skill dan integrasi**
3. Ubah skill menjadi slash command per aksi, misalnya `/ai-code-quality-guard:verify`, dengan `disable-model-invocation` supaya tidak menambah token. SKILL.md diringkas menjadi router sekitar 1 ribu token.
4. Delegasikan ke fitur bawaan: aksi review memanggil `/code-review`, `/simplify`, dan `/security-review`, dan aksi verify memanggil `/verify` dan `/run`.

**Untuk tim**
5. Sediakan potongan `permissions.deny`, dan dokumentasikan cara memakai dcg atau cc-safety-net di samping guard kita untuk perlindungan perintah yang lebih dalam.
6. Siapkan log audit hook dan paket metrik untuk team lead:
   - temuan `scan_diff` per PR;
   - tingkat revert commit buatan AI;
   - bug yang lolos ke produksi;
   - ukuran PR;
   - porsi false positive dari blokir hook.
7. Uji live di Windows dan di tool lain (Codex, Copilot, Cursor).

### Nanti
- Eval tier 2 (sekitar $130–280, hanya kalau mau dipublikasikan): replikasi n = 20, tugas di repo nyata dengan test tersembunyi, tanding ulang dengan pesaing dalam mode interaktif, dan handoff dua sesi.
- Kerangka catatan handoff otomatis di PreCompact.
- Stop check "kode berubah setelah test terakhir", hanya kalau ada skenario eval yang membuktikannya.
- Publikasi ke marketplace publik. Repo ini private, jadi ini butuh keputusan Anda.

### Dibuang atau dijadikan opt-in
- Self-check ala Karpathy di core. Head-to-head menunjukkan aturan ini merugikan di S14 dan S19.
- Guard dengan 50 paket aturan buatan sendiri. Lebih baik pakai dcg atau cc-safety-net berdampingan.
- Review LLM di setiap Stop, dan paket bahasa yang selalu aktif.
- Kandidat yang perlu diuji dulu dibanding prompt biasa: aksi `debug`, `optimize`, dan `explain`, serta baris core yang tidak punya ruang perbaikan di model mana pun.

## Roast terhadap analisa ini
- **Model dan sampel.** Semua angka berasal dari satu model (Opus 5.5), n kecil, dan fixture sintetis. "Tanpa ruang perbaikan" berarti tanpa ruang perbaikan *di model itu*. Model yang lebih kecil atau model lain bisa berbeda, jadi aturan sebaiknya dipindah, bukan dihapus, sebelum eval multi-model.
- **S2 juga mengandung preferensi.** Data contoh baseline selalu diberi label sehingga terlihat, jadi "kegagalannya" adalah soal kebijakan, bukan bug yang tersembunyi.
- **Beberapa temuan belum diverifikasi live.** Klaim bahwa timeout hook berarti perintah diizinkan, serta perilaku `python3` di Windows, belum diuji langsung. Prioritasnya tetap tinggi karena perbaikannya murah.
- **Slash command per aksi adalah opini desain.** Belum ada data bahwa pengguna akan mengetiknya.
- **Daftar "Sekarang" belum menghapus satu pun aturan core yang tanpa ruang perbaikan.** Kalau eval tier 1 tidak berjalan dalam satu rilis, core ramping sebaiknya langsung dijadikan default.
