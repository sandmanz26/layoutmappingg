#!/usr/bin/env python3
"""session_context.py - optional Claude Code SessionStart hook (stdlib only, any OS).

Detects facts the agent otherwise guesses: OS and shell, package manager (from lockfiles), runtime
versions (from manifests), the repo's test/lint/build commands and monorepo layout. Prints one short
summary (<= 600 chars) as SessionStart `additionalContext`, so it is also re-injected after compaction
when the hook matcher includes `compact`.

  settings.json:  "SessionStart": [{"matcher": "startup|resume|clear|compact",
                     "hooks": [{"type": "command", "command": "python3 \"$CLAUDE_PROJECT_DIR/.claude/skills/ai-code-quality-guard/hooks/session_context.py\"", "timeout": 10}]}]

Usage: session_context.py [--with-core] [--handoff] [--plain] [--dir PATH] [--self-test]
  default      read the hook payload (JSON) on stdin, print {"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": ...}}
  --with-core  also prepend core/ai-code-quality-core.md (the always-on defaults). This is how the plugin makes the
               core passive. Skipped when ~/.claude/rules or <project>/.claude/rules already has
               ai-code-quality-guard.md (no double load), or when the environment sets QG_CORE=0.
  --handoff    also add the current branch's handoff note (docs/agent/handoff/<branch>.md or .agent/handoff/<branch>.md,
               '/' in the branch name -> '-'): its path, the first 1,500 chars, and a staleness warning when the
               commit stamped in the note ("@ <sha>") is not HEAD. Detached HEAD: used only if exactly one note exists.
               Git state is read from .git files (worktrees and packed-refs included); no git command is run.
  --plain      print the summary as plain text (other tools, or to see what the agent gets)
It never blocks a session: any error -> exit 0 with no output. Reads files only; runs no commands.
"""
import json
import os
import platform
import re
import sys

MAX = 600
LOCKS = [  # (file, manager)
    ("pnpm-lock.yaml", "pnpm"), ("yarn.lock", "yarn"), ("bun.lock", "bun"), ("bun.lockb", "bun"),
    ("package-lock.json", "npm"), ("npm-shrinkwrap.json", "npm"),
    ("uv.lock", "uv"), ("poetry.lock", "poetry"), ("Pipfile.lock", "pipenv"), ("pdm.lock", "pdm"),
    ("Cargo.lock", "cargo"), ("go.sum", "go"), ("composer.lock", "composer"), ("Gemfile.lock", "bundler"),
    ("pubspec.lock", "pub"), ("packages.lock.json", "nuget"), ("mix.lock", "mix"), ("Package.resolved", "swiftpm"),
    ("gradle.lockfile", "gradle"), ("flake.lock", "nix"),
]


def read(root, name, limit=200_000):
    try:
        with open(os.path.join(root, name), encoding="utf-8-sig", errors="replace") as fh:
            return fh.read(limit)
    except OSError:
        return ""


def find_root(start):
    d = os.path.abspath(start)
    while True:
        if os.path.exists(os.path.join(d, ".git")):
            return d
        parent = os.path.dirname(d)
        if parent == d:
            return os.path.abspath(start)
        d = parent


def os_shell():
    system = platform.system() or sys.platform
    rel = platform.release()
    osname = {"Darwin": "macOS"}.get(system, system) + (" " + rel if system == "Windows" else "")
    if system == "Linux" and "microsoft" in rel.lower():
        osname = "Linux (WSL)"
    shell = os.environ.get("SHELL", "")
    if shell:
        shell = os.path.basename(shell)
        if system == "Windows":
            shell += " (Git Bash/MSYS)"
    elif system == "Windows":
        # PSModulePath is set for every process on Windows, so it does not prove PowerShell; say what is known.
        shell = "PowerShell or cmd (check $PSVersionTable; 5.1 has no &&)"
    return osname, shell or "unknown"


def package_json(root):
    try:
        return json.loads(read(root, "package.json") or "{}")
    except ValueError:
        return {}


def detect(root):
    facts = {}
    files = set(os.listdir(root)) if os.path.isdir(root) else set()
    managers = []
    for f, m in LOCKS:
        if f in files and m not in managers:
            managers.append(m)
    pj = package_json(root) if "package.json" in files else {}
    pm_field = pj.get("packageManager", "") if isinstance(pj, dict) else ""
    if pm_field:
        name = pm_field.split("@")[0]
        if name and name not in managers:
            managers.insert(0, name)
    js = [m for m in managers if m in ("pnpm", "yarn", "bun", "npm")]
    if len(js) > 1:
        facts["warn"] = "several JS lockfiles (%s): use %s" % ("+".join(js), js[0])
    if "package.json" in files and not js:
        managers.insert(0, "npm?")
    facts["pm"] = managers

    v = []
    eng = (pj.get("engines") or {}) if isinstance(pj, dict) else {}
    if eng.get("node"):
        v.append("node " + eng["node"])
    for f, label in ((".nvmrc", "node"), (".node-version", "node"), (".python-version", "python"),
                     (".ruby-version", "ruby"), (".java-version", "java")):
        t = read(root, f).strip().splitlines()
        if t and not any(x.startswith(label + " ") for x in v):
            v.append("%s %s" % (label, t[0].strip()))
    tv = read(root, ".tool-versions")
    for line in tv.splitlines()[:8]:
        parts = line.split()
        if len(parts) >= 2 and not any(x.startswith(parts[0] + " ") for x in v):
            v.append("%s %s" % (parts[0], parts[1]))
    py = read(root, "pyproject.toml")
    m = re.search(r"requires-python\s*=\s*[\"']([^\"']+)", py)
    if m and not any(x.startswith("python ") for x in v):
        v.append("python " + m.group(1))
    m = re.search(r"^go\s+(\d+\.\d+(?:\.\d+)?)", read(root, "go.mod"), re.M)
    if m:
        v.append("go " + m.group(1))
    rt = read(root, "rust-toolchain.toml") or read(root, "rust-toolchain")
    m = re.search(r"channel\s*=\s*\"([^\"]+)\"", rt) or re.match(r"\s*([\w.\-]+)", rt)
    if m:
        v.append("rust " + m.group(1))
    m = re.search(r"\"version\"\s*:\s*\"([^\"]+)\"", read(root, "global.json"))
    if m:
        v.append("dotnet-sdk " + m.group(1))
    for f in sorted(files):
        if f.endswith((".csproj", ".fsproj")):
            m = re.search(r"<TargetFrameworks?>([^<]+)<", read(root, f))
            if m:
                v.append(m.group(1))
            break
    gradle = read(root, "build.gradle.kts") or read(root, "build.gradle")
    m = re.search(r"languageVersion\.set\(\s*JavaLanguageVersion\.of\((\d+)\)|JavaVersion\.VERSION_(\d+)", gradle)
    if m:
        v.append("java " + (m.group(1) or m.group(2)))
    m = re.search(r"<(?:maven\.compiler\.release|java\.version)>([^<]+)<", read(root, "pom.xml"))
    if m:
        v.append("java " + m.group(1))
    m = re.search(r"\"php\"\s*:\s*\"([^\"]+)\"", read(root, "composer.json"))
    if m:
        v.append("php " + m.group(1))
    m = re.search(r"sdk:\s*['\"]?([^'\"\n]+)", read(root, "pubspec.yaml"))
    if m:
        v.append("dart " + m.group(1).strip())
    deps = {}
    if isinstance(pj, dict):
        for k in ("dependencies", "devDependencies"):
            deps.update(pj.get(k) or {})
    for lib in ("next", "react", "vue", "@angular/core", "svelte", "typescript", "vite", "express"):
        if lib in deps:
            v.append("%s %s" % (lib.split("/")[-1], deps[lib]))
    facts["versions"] = v[:8]

    cmds = []
    run = {"pnpm": "pnpm", "yarn": "yarn", "bun": "bun run", "npm": "npm run", "npm?": "npm run"}.get(js[0] if js else "npm?")
    scripts = (pj.get("scripts") or {}) if isinstance(pj, dict) else {}
    for s in ("test", "lint", "typecheck", "check", "build"):
        if s in scripts:
            cmds.append(("npm test" if s == "test" and run in ("npm run",) else "%s %s" % (run, s)))
    mk = read(root, "Makefile") + read(root, "makefile")
    for t in ("test", "lint", "check"):
        if re.search(r"^%s\s*:" % t, mk, re.M):
            cmds.append("make " + t)
    jf = read(root, "justfile") + read(root, "Justfile")
    for t in ("test", "lint"):
        if re.search(r"^%s\b[^\n]*:" % t, jf, re.M):
            cmds.append("just " + t)
    if py or "setup.py" in files or "pytest.ini" in files or "tox.ini" in files:
        prefix = "uv run " if "uv" in managers else "poetry run " if "poetry" in managers else ""
        if "pytest" in py or "pytest.ini" in files or os.path.isdir(os.path.join(root, "tests")):
            cmds.append(prefix + "pytest")
        if "[tool.ruff" in py or "ruff.toml" in files:
            cmds.append(prefix + "ruff check")
        if "[tool.mypy" in py:
            cmds.append(prefix + "mypy")
    if "go.mod" in files:
        cmds.append("go test ./...")
    if "Cargo.toml" in files:
        cmds.append("cargo test")
    if any(f.endswith((".sln", ".slnx", ".csproj", ".fsproj")) for f in files):
        cmds.append("dotnet test")
    if "gradlew" in files or "gradlew.bat" in files:
        cmds.append(("gradlew.bat" if platform.system() == "Windows" else "./gradlew") + " test")
    elif "pom.xml" in files:
        cmds.append("./mvnw test" if "mvnw" in files else "mvn test")
    if "composer.json" in files and "test" in read(root, "composer.json"):
        cmds.append("composer test")
    if "Gemfile" in files:
        cmds.append("bundle exec rspec" if os.path.isdir(os.path.join(root, "spec")) else "bundle exec rake test")
    if "pubspec.yaml" in files:
        cmds.append("flutter test" if "flutter" in read(root, "pubspec.yaml") else "dart test")
    if "mix.exs" in files:
        cmds.append("mix test")
    seen, uniq = set(), []
    for c in cmds:
        if c not in seen:
            seen.add(c)
            uniq.append(c)
    facts["cmds"] = uniq[:6]
    mono = [n for n in ("pnpm-workspace.yaml", "turbo.json", "nx.json", "lerna.json", "go.work") if n in files]
    if isinstance(pj, dict) and pj.get("workspaces"):
        mono.append("package.json workspaces")
    if "[workspace]" in read(root, "Cargo.toml"):
        mono.append("cargo workspace")
    facts["mono"] = mono
    ci = []
    if os.path.isdir(os.path.join(root, ".github", "workflows")):
        ci.append("GitHub Actions")
    for f, label in ((".gitlab-ci.yml", "GitLab CI"), ("azure-pipelines.yml", "Azure Pipelines"), ("Jenkinsfile", "Jenkins")):
        if f in files:
            ci.append(label)
    facts["ci"] = ci
    return facts


def summary(root):
    osname, shell = os_shell()
    f = detect(root)
    parts = ["Env (detected by session_context.py; files beat memory): %s, shell %s." % (osname, shell)]
    if f["pm"]:
        parts.append("Package manager: %s (use it; don't mix)." % ", ".join(f["pm"]))
    if f.get("warn"):
        parts.append("Note: " + f["warn"] + ".")
    if f["versions"]:
        parts.append("Versions: %s." % "; ".join(f["versions"]))
    if f["cmds"]:
        parts.append("Checks: %s." % " | ".join(f["cmds"]))
    if f["mono"]:
        parts.append("Monorepo: %s (run per package)." % ", ".join(f["mono"]))
    if f["ci"]:
        parts.append("CI: %s." % ", ".join(f["ci"]))
    text = " ".join(parts)
    return text if len(text) <= MAX else text[: MAX - 3] + "..."


HANDOFF_DIRS = (("docs", "agent", "handoff"), (".agent", "handoff"))
HANDOFF_MAX = 1500


def git_head(root):
    """(branch or None, head sha or '') from .git files only. Detached HEAD -> (None, sha)."""
    dotgit = os.path.join(root, ".git")
    gitdir = dotgit
    if os.path.isfile(dotgit):  # worktree or submodule: "gitdir: <path>"
        m = re.match(r"gitdir:\s*(.+)", read(root, ".git").strip())
        if not m:
            return None, ""
        gitdir = os.path.normpath(os.path.join(root, m.group(1).strip()))
    common = gitdir
    cd = read(gitdir, "commondir").strip()
    if cd:
        common = os.path.normpath(os.path.join(gitdir, cd))
    head = read(gitdir, "HEAD").strip()
    if not head:
        return None, ""
    if not head.startswith("ref:"):
        return None, head
    ref = head[4:].strip()
    branch = ref[len("refs/heads/"):] if ref.startswith("refs/heads/") else ref
    sha = read(gitdir, ref).strip() or read(common, ref).strip()
    if not sha:
        for line in read(common, "packed-refs").splitlines():
            parts = line.split()
            if len(parts) == 2 and parts[1] == ref:
                sha = parts[0]
                break
    return branch, sha


def handoff_note(root):
    """(relative path, text, head sha, branch) of the current branch's handoff note, or None."""
    branch, sha = git_head(root)
    cands = []
    if branch:
        safe = re.sub(r"[^A-Za-z0-9._-]+", "-", branch).strip("-") or "branch"
        for d in HANDOFF_DIRS:
            cands.append(os.path.join(*(d + (safe + ".md",))))
            if safe != branch:
                cands.append(os.path.join(*(d + tuple(branch.split("/")[:-1]) + (branch.split("/")[-1] + ".md",))))
    else:  # detached HEAD: only an unambiguous single note
        notes = []
        for d in HANDOFF_DIRS:
            full = os.path.join(root, *d)
            if os.path.isdir(full):
                notes += [os.path.join(*(d + (f,))) for f in sorted(os.listdir(full)) if f.endswith(".md")]
        cands = notes if len(notes) == 1 else []
    for rel in cands:
        text = read(root, rel, limit=20_000)
        if text.strip():
            return rel.replace(os.sep, "/"), text, sha, branch
    return None


def handoff_context(root):
    found = handoff_note(root)
    if not found:
        return ""
    rel, text, sha, branch = found
    head = "\n".join(text.splitlines()[:6])
    m = re.search(r"@\s*([0-9a-f]{7,40})\b", head)
    if not m:
        stale = "It has no '@ <commit>' stamp: check git log before trusting it."
    elif sha and not sha.startswith(m.group(1)) and not m.group(1).startswith(sha[:7]):
        stale = ("STALE: written at %s, HEAD is %s - commits after the note are not described in it." % (m.group(1)[:7], sha[:7]))
    else:
        stale = "Stamped at HEAD."
    body = text.strip()
    if len(body) > HANDOFF_MAX:
        body = body[:HANDOFF_MAX].rstrip() + "\n[... truncated - read the file]"
    return ("Handoff note for %s: %s. %s Run its Verify command before trusting anything marked done; "
            "rewrite the note before you stop (ai-code-quality-guard actions/handoff.md).\n%s"
            % ("branch " + branch if branch else "detached HEAD", rel, stale, body))


def self_test():
    import tempfile
    fails = []
    base = tempfile.mkdtemp(prefix="qg-session-ctx-")

    def mk(name, files):
        d = os.path.join(base, name)
        os.makedirs(os.path.join(d, ".git"))
        for p, c in files.items():
            full = os.path.join(d, p)
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "w", encoding="utf-8") as fh:
                fh.write(c)
        return d

    cases = [
        ("pnpm-node", {"package.json": json.dumps({"packageManager": "pnpm@9.1.0", "engines": {"node": ">=20"},
                                                   "scripts": {"test": "vitest", "lint": "eslint ."},
                                                   "dependencies": {"next": "15.1.0", "react": "19.0.0"}}),
                       "pnpm-lock.yaml": "", "pnpm-workspace.yaml": "", ".github/workflows/ci.yml": ""},
         ["pnpm", "node >=20", "pnpm test", "pnpm lint", "next 15.1.0", "Monorepo", "GitHub Actions"], ["npm run", "| npm test"]),
        ("two-locks", {"package.json": "{}", "package-lock.json": "{}", "yarn.lock": ""}, ["several JS lockfiles"], []),
        ("npm-test", {"package.json": json.dumps({"scripts": {"test": "node --test"}}), "package-lock.json": "{}"},
         ["npm test", "Package manager: npm"], []),
        ("uv-python", {"pyproject.toml": "[project]\nrequires-python = \">=3.11\"\n[tool.ruff]\n[tool.pytest.ini_options]\n",
                       "uv.lock": ""}, ["uv", "python >=3.11", "uv run pytest", "uv run ruff check"], []),
        ("go", {"go.mod": "module x\n\ngo 1.23.2\n", "go.sum": ""}, ["go 1.23.2", "go test ./..."], []),
        ("rust-ws", {"Cargo.toml": "[workspace]\nmembers=[]\n", "Cargo.lock": "", "rust-toolchain.toml": "[toolchain]\nchannel = \"1.82\"\n"},
         ["cargo", "rust 1.82", "cargo test", "cargo workspace"], []),
        ("dotnet", {"App.csproj": "<Project><PropertyGroup><TargetFramework>net9.0</TargetFramework></PropertyGroup></Project>",
                    "global.json": "{\"sdk\": {\"version\": \"9.0.100\"}}"}, ["net9.0", "dotnet-sdk 9.0.100", "dotnet test"], []),
        ("java-gradle", {"build.gradle.kts": "java { toolchain { languageVersion.set(JavaLanguageVersion.of(21)) } }", "gradlew": ""},
         ["java 21", "gradlew test"], []),
        ("php-ruby-mix", {"composer.json": "{\"require\": {\"php\": \"^8.3\"}, \"scripts\": {\"test\": \"phpunit\"}}",
                          "composer.lock": "", "Gemfile": "", "spec/a_spec.rb": ""},
         ["composer", "php ^8.3", "composer test", "bundle exec rspec"], []),
        ("empty", {}, ["Env (detected"], ["Package manager", "Checks"]),
    ]
    for name, files, want, absent in cases:
        out = summary(mk(name, files))
        for w in want:
            if w not in out:
                fails.append("%s: missing %r in %r" % (name, w, out))
        for a in absent:
            if a in out:
                fails.append("%s: unexpected %r in %r" % (name, a, out))
        if len(out) > MAX:
            fails.append("%s: %d chars > %d" % (name, len(out), MAX))
    # long input is truncated to MAX
    big = mk("big", {"package.json": json.dumps({"scripts": {s: "x" for s in ("test", "lint", "typecheck", "check", "build")},
                                                 "dependencies": {k: "1.0.0-" + "x" * 80 for k in ("next", "react", "vue", "svelte", "vite")}}),
                     "Makefile": "test:\nlint:\ncheck:\n", "go.mod": "go 1.22\n", "Cargo.toml": "[workspace]\n"})
    if len(summary(big)) > MAX:
        fails.append("big: not truncated")
    # hook contract: JSON on stdout with SessionStart + additionalContext; never non-zero
    import subprocess
    payload = json.dumps({"session_id": "s", "cwd": os.path.join(base, "go"), "hook_event_name": "SessionStart", "source": "compact"})
    for data in (payload.encode(), b"", b"not json", b"\xef\xbb\xbf" + payload.encode()):
        p = subprocess.run([sys.executable, os.path.abspath(__file__)], input=data, capture_output=True, cwd=base)
        if p.returncode != 0:
            fails.append("hook exit %s for input %r" % (p.returncode, data[:20]))
            continue
        try:
            out = json.loads(p.stdout)
            hso = out["hookSpecificOutput"]
            assert hso["hookEventName"] == "SessionStart" and hso["additionalContext"]
            if data and data != b"not json" and "go 1.23" not in hso["additionalContext"] and "go test" not in hso["additionalContext"]:
                fails.append("hook did not use payload cwd: %r" % hso["additionalContext"])
        except Exception as e:
            fails.append("bad hook JSON for %r: %s %r" % (data[:20], e, p.stdout[:200]))
    # --with-core: core is prepended; skipped when a rules file already carries it or QG_CORE=0
    n_core = 0
    fake_home = os.path.join(base, "home-empty")
    os.makedirs(fake_home)
    core = core_text(os.path.join(base, "go"), home=fake_home)
    n_core += 1
    if "AI code quality defaults" not in core:
        fails.append("core_text did not return the core file")
    proj = mk("has-rule", {".claude/rules/" + RULE_NAME: "x"})
    n_core += 1
    if core_text(proj, home=fake_home):
        fails.append("core sent although project .claude/rules has it")
    home_rule = os.path.join(base, "home-rule")
    os.makedirs(os.path.join(home_rule, ".claude", "rules"))
    open(os.path.join(home_rule, ".claude", "rules", RULE_NAME), "w").close()
    n_core += 1
    if core_text(os.path.join(base, "go"), home=home_rule):
        fails.append("core sent although ~/.claude/rules has it")
    env = dict(os.environ, HOME=fake_home, USERPROFILE=fake_home)
    for qg_core, want_core in (("1", True), ("0", False)):
        env["QG_CORE"] = qg_core
        p = subprocess.run([sys.executable, os.path.abspath(__file__), "--with-core"], input=payload.encode(),
                           capture_output=True, cwd=base, env=env)
        n_core += 1
        try:
            ctx = json.loads(p.stdout)["hookSpecificOutput"]["additionalContext"]
            if ("AI code quality defaults" in ctx) != want_core or "go test" not in ctx or len(ctx) > 9000:
                fails.append("--with-core QG_CORE=%s gave %r" % (qg_core, ctx[:120]))
        except Exception as e:
            fails.append("--with-core bad JSON: %s %r" % (e, p.stdout[:200]))
    n_handoff = handoff_tests(base, fails)
    for f in fails:
        print("FAIL", f)
    print("session_context self-test: %d cases, %d failures  [%s]" % (len(cases) + 5 + n_core + n_handoff, len(fails), base))
    return 1 if fails else 0


def handoff_tests(base, fails):
    """Handoff injection: branch with '/', staleness, detached HEAD, worktree .git file, packed-refs, size caps."""
    import subprocess
    n = 0

    def g(d, *a):
        return subprocess.run(["git"] + list(a), cwd=d, capture_output=True, text=True).stdout.strip()

    d = os.path.join(base, "handoff-repo")
    os.makedirs(d)
    for a in (["init", "-q", "-b", "feature/login-form"], ["config", "user.email", "t@example.com"], ["config", "user.name", "t"]):
        g(d, *a)
    open(os.path.join(d, "a.txt"), "w").close()
    g(d, "add", "-A")
    g(d, "commit", "-qm", "base")
    sha = g(d, "rev-parse", "HEAD")
    note_dir = os.path.join(d, "docs", "agent", "handoff")
    os.makedirs(note_dir)
    note = os.path.join(note_dir, "feature-login-form.md")
    with open(note, "w") as fh:
        fh.write("# Handoff: login form - 2026-12-20 @ %s (agent)\nNext step: wire submit\nVerify: `npm test`\n" % sha[:7] + "x" * 3000)
    ctx = handoff_context(d)
    n += 1
    if "docs/agent/handoff/feature-login-form.md" not in ctx or "Stamped at HEAD" not in ctx or "Next step: wire submit" not in ctx:
        fails.append("handoff: branch with '/' not found or not fresh: %r" % ctx[:300])
    n += 1
    if len(ctx) > HANDOFF_MAX + 400 or "truncated" not in ctx:
        fails.append("handoff: not truncated (%d chars)" % len(ctx))
    with open(os.path.join(d, "b.txt"), "w") as fh:
        fh.write("b")
    g(d, "add", "-A")
    g(d, "commit", "-qm", "more")
    n += 1
    if "STALE" not in handoff_context(d):
        fails.append("handoff: stale note (sha != HEAD) not flagged")
    g(d, "pack-refs", "--all")
    n += 1
    if git_head(d) != ("feature/login-form", g(d, "rev-parse", "HEAD")):
        fails.append("handoff: packed-refs HEAD not resolved: %r" % (git_head(d),))
    g(d, "checkout", "-q", "--detach")
    n += 1
    if "detached HEAD" not in handoff_context(d):
        fails.append("handoff: detached HEAD with one note not injected")
    with open(os.path.join(note_dir, "other.md"), "w") as fh:
        fh.write("# Handoff: other\n")
    n += 1
    if handoff_context(d):
        fails.append("handoff: detached HEAD with 2 notes must inject nothing")
    g(d, "checkout", "-q", "feature/login-form")
    wt = os.path.join(base, "handoff-wt")
    g(d, "worktree", "add", "-q", "-b", "fix/x", wt)
    os.makedirs(os.path.join(wt, ".agent", "handoff"))
    with open(os.path.join(wt, ".agent", "handoff", "fix-x.md"), "w") as fh:
        fh.write("# Handoff: x\nVerify: `make test`\n")
    ctx = handoff_context(wt)
    n += 1
    if ".agent/handoff/fix-x.md" not in ctx or "no '@ <commit>' stamp" not in ctx:
        fails.append("handoff: worktree/.agent note not found: %r" % ctx[:200])
    n += 1
    if handoff_context(os.path.join(base, "go")):
        fails.append("handoff: repo without a note must inject nothing")
    # end to end: --with-core --handoff stays well under the 10,000-char hook cap
    env = dict(os.environ, HOME=os.path.join(base, "home-empty"), USERPROFILE=os.path.join(base, "home-empty"), QG_CORE="1")
    env.pop("CLAUDE_PROJECT_DIR", None)
    p = subprocess.run([sys.executable, os.path.abspath(__file__), "--with-core", "--handoff"],
                       input=json.dumps({"cwd": d, "hook_event_name": "SessionStart", "source": "resume"}).encode(),
                       capture_output=True, env=env)
    n += 1
    try:
        ctx = json.loads(p.stdout)["hookSpecificOutput"]["additionalContext"]
        if "AI code quality defaults" not in ctx or "Handoff note" not in ctx or len(ctx) > 5000:
            fails.append("handoff e2e: %d chars, %r" % (len(ctx), ctx[:100]))
    except Exception as e:
        fails.append("handoff e2e bad JSON: %s %r" % (e, p.stdout[:200]))
    return n


CORE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "core", "ai-code-quality-core.md")
RULE_NAME = "ai-code-quality-guard.md"


def core_text(root, home=None):
    """The always-on core, unless a rules file already loads it (avoid sending it twice) or QG_CORE=0."""
    if os.environ.get("QG_CORE", "1") == "0":
        return ""
    home = home or os.path.expanduser("~")
    for rules_dir in (os.path.join(home, ".claude", "rules"), os.path.join(root, ".claude", "rules")):
        if os.path.isfile(os.path.join(rules_dir, RULE_NAME)):
            return ""
    try:
        with open(CORE_FILE, encoding="utf-8") as fh:
            return fh.read().strip()
    except OSError:
        return ""  # core missing: still send the environment summary


def main(argv):
    if "--self-test" in argv:
        return self_test()
    root = None
    if "--dir" in argv:
        i = argv.index("--dir")
        root = argv[i + 1] if i + 1 < len(argv) else None
    plain = "--plain" in argv
    cwd = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
    if not plain and not root:
        try:
            raw = sys.stdin.buffer.read() if not sys.stdin.isatty() else b""
            data = json.loads(raw.decode("utf-8-sig")) if raw.strip() else {}
            if isinstance(data, dict) and data.get("cwd"):
                cwd = data["cwd"]
        except Exception:
            pass  # malformed payload: fall back to the process cwd (this hook must never block a session)
    root = os.path.abspath(root) if root else find_root(cwd)
    text = summary(root)
    if "--with-core" in argv:
        core = core_text(root)
        text = core + "\n\n" + text if core else text
    if "--handoff" in argv:
        note = handoff_context(root)
        text = text + "\n\n" + note if note else text
    if plain:
        print(text)
    else:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": text}}))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except Exception:
        sys.exit(0)  # never break session start
