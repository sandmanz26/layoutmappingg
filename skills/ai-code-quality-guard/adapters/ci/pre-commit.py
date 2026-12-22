#!/usr/bin/env python3
"""Optional local git pre-commit hook (cross-platform). Install by copying to .git/hooks/pre-commit
(on Linux/macOS also `chmod +x .git/hooks/pre-commit`). Blocks the commit on HIGH findings in staged changes.
Edit SKILL_PATH if the skill lives elsewhere."""
import os
import subprocess
import sys

SKILL_PATH = os.path.join(".agents", "skills", "ai-code-quality-guard")
top = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip()
scanner = os.path.join(top, SKILL_PATH, "scripts", "scan_diff.py")
if not os.path.isfile(scanner):
    print("pre-commit: %s not found; skipping ai-code-quality-guard scan" % scanner, file=sys.stderr)
    sys.exit(0)
sys.exit(subprocess.run([sys.executable, scanner, "--staged"]).returncode)
