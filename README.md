# ai-code-quality-guard

Plugin Claude Code (plus file aturan untuk Codex, Copilot, Cursor, Gemini, Cline, dan Windsurf) yang membuat AI coding agent bekerja lebih benar, jujur, efisien, dan tidak bias, di bahasa pemrograman apa pun.

Branch ini hanya berisi plugin dan riset pendukungnya. Branch ini terpisah dari kode aplikasi di repo ini.

## Pasang (Claude Code)

```
/plugin marketplace add sandmanz26/layoutmappingg#ai-code-quality-guard
/plugin install ai-code-quality-guard@ai-quality-tools
```

Panduan lengkap (cara lain, tool selain Claude Code, hook dan CI) ada di [skills/ai-code-quality-guard/README.md](skills/ai-code-quality-guard/README.md).

## Isi branch

| Path | Isi |
|---|---|
| `.claude-plugin/marketplace.json` | Marketplace `ai-quality-tools` yang menunjuk ke plugin |
| `skills/ai-code-quality-guard/` | Plugin: core always-on, skill dengan 8 aksi, hook, pemindai diff, adapter, eval |
| `reports/` | Enam laporan riset yang menjadi dasar desain plugin |
| `research_notes/` | Catatan riset mentah per putaran |

## Cek

```bash
python3 skills/ai-code-quality-guard/scripts/selftest.py
```
