#!/usr/bin/env python3
"""scan_diff.py - flag common AI-agent red flags in a git diff (stdlib only).

Usage:
  scan_diff.py                 # working tree (staged + unstaged + untracked) vs HEAD
  scan_diff.py --staged        # index vs HEAD (use in pre-commit)
  scan_diff.py origin/main     # working tree vs a base ref (use in CI / before a PR)
Options:
  --strict          also fail (exit 1) on MEDIUM findings
  --json            machine-readable output
  --max-lines N     "large diff" threshold (default 400)
  --exclude GLOB    skip paths matching GLOB (repeatable)

Checks (HIGH blocks, MEDIUM needs a human look): deleted/skipped/focused tests, removed assertions, neutered
test scripts, swallowed errors, lint/type/security-scanner suppressions (many languages), TLS verification off,
debugger statements, possible secrets, .env files; MEDIUM: modified tests, new dependencies (npm, PyPI, Cargo,
Go, Composer, Gem, NuGet, Gradle, pub, SwiftPM), second lockfile, TODO/mock/placeholder, debug prints, `any`,
curl|sh, GitHub Actions not pinned to a SHA, unpinned Docker base image, privileged K8s settings,
CRLF in shell scripts, diffs over --max-lines; efficiency/flakiness (MEDIUM): `await` inside a JS/TS loop,
`SELECT *`, Python `requests` call without `timeout`, `.unwrap()` in non-test Rust, sleeps/timeouts in tests;
override/clean/test depth (MEDIUM): file mostly rewritten or shrunk, exported/public symbol removed, `!important`
added, duplicate-named component (Button2/ButtonNew/...), error handling changed with no test change,
new test file without assertions.

Exit codes: 0 = no HIGH findings, 1 = HIGH findings (or MEDIUM with --strict), 2 = usage/git error.
Suppress one line on purpose by adding a comment containing `qg-allow: <reason>` to it.
"""
import argparse
import fnmatch
import json
import os
import re
import subprocess
import sys

HIGH, MEDIUM = "HIGH", "MEDIUM"

TEST_PATH_RE = re.compile(
    r"(^|/)(tests?|__tests__|spec|specs|e2e|cypress|playwright)/"
    r"|(^|/)test_[^/]+\.py$|_test\.(py|go|rb|exs?)$"
    r"|\.(test|spec)\.[cm]?[jt]sx?$|Tests?\.(java|kt|cs|swift)$|_spec\.rb$",
    re.I,
)
SKIP_PATH_RE = re.compile(
    r"(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock|go\.sum|uv\.lock|composer\.lock|Gemfile\.lock)$"
    r"|\.min\.(js|css)$|\.map$|(^|/)(dist|build|vendor|node_modules)/|\.snap$",
    re.I,
)
CONFIG_EXT_RE = re.compile(r"\.(json|ya?ml|toml|cfg|ini|conf|properties|xml|csproj|gradle|kts|tf|hcl)$"
                           r"|(^|/)(Makefile|justfile|Taskfile|Dockerfile[^/]*|[^/]*\.Dockerfile)$", re.I)
CODE_EXT_RE = re.compile(r"\.(py|pyi|[cm]?[jt]sx?|go|rs|java|kt|kts|groovy|cs|fs|vb|rb|php|swift|m|mm|scala|vue|svelte|dart"
                         r"|c|cc|cxx|cpp|h|hh|hpp|sh|bash|zsh|ps1|psm1|bat|cmd|lua|ex|exs|sql|tf|hcl)$", re.I)
DOC_EXT_RE = re.compile(r"\.(md|mdx|markdown|rst|txt|adoc|org|html?)$", re.I)
WORKFLOW_RE = re.compile(r"(^|/)\.github/(workflows/[^/]+|actions/.+/action)\.ya?ml$|(^|/)action\.ya?ml$", re.I)
DOCKERFILE_RE = re.compile(r"(^|/)(Dockerfile[^/]*|[^/]*\.Dockerfile|Containerfile)$", re.I)
SHELL_FILE_RE = re.compile(r"\.(sh|bash|zsh)$", re.I)

# --- line rules: (id, severity, regex, message, scope) scope: any|test|nontest|code_nontest
LINE_RULES = [
    ("test-skip", HIGH,
     re.compile(r"\b(it|test|describe|context|suite)\.(skip|only|todo)\s*\(|(?<![\w.$])(xit|xtest|xdescribe|fit|fdescribe)\s*\("
                r"|@pytest\.mark\.(skip|skipif|xfail)\b|\bpytest\.(skip|xfail)\s*\(|@unittest\.(skip|expectedFailure)"
                r"|\bt\.Skip(Now|f)?\s*\(|@(Disabled|Ignore)\b|#\[ignore\]|\.skip\s*\(|--passWithNoTests"
                r"|\[(Fact|Theory)\s*\(\s*Skip\s*=|\[Ignore(\(|\])|markTestSkipped\s*\(|\bXCTSkip\w*\s*\(|\bskip:\s*(true|['\"])"
                r"|\bpending\s*\(|@Ignore\(|GTEST_SKIP\(\)|\bDISABLED_\w+"),
     "Test skipped/focused/xfail added - this hides failures instead of fixing them", "any"),
    ("test-cmd-neutered", HIGH,
     re.compile(r"\"(test|check|lint|typecheck)[^\"]*\"\s*:\s*\"[^\"]*(\|\|\s*true|\bexit 0\b|echo\b)"),
     "Test/check script made to always succeed", "any"),
    ("empty-catch", HIGH,
     re.compile(r"catch\s*(\([^)]*\))?\s*\{\s*\}|\.catch\(\s*(\(\s*\w*\s*\)|\w+)\s*=>\s*(\{\s*\}|null|undefined|\[\]|\{\s*\}\s*\))\s*\)"
                r"|except\b[^:\n]*:\s*(pass|return\s*(None|\{\}|\[\]|\"\"|''|0|False)?|continue)\s*(#.*)?$"),
     "Swallowed error (empty catch / except-pass / catch returning empty) - fail loud or handle explicitly", "code_nontest"),
    ("bare-except", MEDIUM, re.compile(r"^\s*except\s*:\s*(#.*)?$"),
     "Bare `except:` also catches KeyboardInterrupt/SystemExit - catch specific exceptions", "code_nontest"),
    ("lint-suppress", HIGH,
     re.compile(r"eslint-disable|@ts-ignore|@ts-nocheck|#\s*type:\s*ignore|#\s*noqa|#\s*pylint:\s*disable|#\s*pyright:\s*ignore"
                r"|#\s*mypy:\s*ignore-errors|@SuppressWarnings|@Suppress\(|\[SuppressMessage\(|//\s*nolint|#!?\[allow\("
                r"|#pragma\s+warning\s+disable|#pragma\s+(clang|GCC)\s+diagnostic\s+ignored|//\s*NOLINT"
                r"|@phpstan-ignore|@psalm-suppress|rubocop:disable|swiftlint:disable|//\s*ignore(_for_file)?:"
                r"|#\s*nosec\b|//\s*#nosec|#\s*checkov:skip|tfsec:ignore|trivy:ignore|#\s*hadolint\s+ignore"
                r"|#\s*shellcheck\s+disable|biome-ignore|prettier-ignore|NOSONAR|#\s*pragma:\s*no\s*cover|istanbul\s+ignore|c8\s+ignore"),
     "Lint/type/security-scanner suppression added - fix the cause or justify with `qg-allow: <reason>`", "any"),
    ("insecure-tls", HIGH,
     re.compile(r"\bverify\s*=\s*False\b|InsecureSkipVerify\s*:\s*true|NODE_TLS_REJECT_UNAUTHORIZED[\"']?\s*[:=]\s*[\"']?0"
                r"|rejectUnauthorized\s*:\s*false|strict-ssl\s*[= ]\s*false|--trusted-host\b|sslVerify\s*[= ]\s*false"
                r"|http\.sslVerify\s+false|CURLOPT_SSL_VERIFY(PEER|HOST)\s*,\s*(false|0)\b|ServerCertificateValidationCallback\s*=.*=>\s*true"
                r"|check_hostname\s*=\s*False|CERT_NONE\b|--no-check-certificate\b|(?<![\w-])curl\b[^|\n]*\s(-k|--insecure)\b"
                r"|SkipCertificateCheck|InsecureRequestWarning", re.I),
     "TLS/certificate verification disabled - fix the CA bundle/proxy config instead (NODE_EXTRA_CA_CERTS, REQUESTS_CA_BUNDLE, ...)",
     "nontest_nodoc"),
    ("pipe-to-shell", MEDIUM,
     re.compile(r"\b(curl|wget)\b[^|\n]*\|\s*(sudo\s+)?(ba|z|da)?sh\b|\b(iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^|\n]*\|\s*iex\b"
                r"|\biex\s*\(\s*(New-Object\s+Net\.WebClient|iwr|irm)", re.I),
     "Remote script piped straight into a shell - pin a version and verify a checksum, or use the package manager", "nodoc"),
    ("unpinned-action", MEDIUM,
     re.compile(r"^\s*-?\s*uses:\s*['\"]?(?!\./|docker://)[\w.-]+/[\w./-]+@(?![0-9a-f]{40}\b)[^\s'\"#]+"),
     "GitHub Action pinned to a tag/branch, not a commit SHA - tags can be moved (tj-actions 2025); pin `@<sha> # vX`",
     "workflow"),
    ("docker-latest", MEDIUM,
     re.compile(r"^\s*FROM\s+(--platform=\S+\s+)?(?!scratch\b)[^\s:@]+(:latest)?(\s+AS\s+\S+)?\s*$", re.I),
     "Base image without a pinned tag/digest (or :latest) - builds are not reproducible", "dockerfile"),
    ("k8s-privileged", MEDIUM,
     re.compile(r"^\s*(privileged|allowPrivilegeEscalation|hostNetwork|hostPID)\s*:\s*true\b|runAsUser\s*:\s*0\b"),
     "Privileged/root container setting - needs an explicit reason", "yaml"),
    ("ts-any", MEDIUM, re.compile(r"\bas\s+any\b|:\s*any\b(?!\w)|<any>|@ts-expect-error"),
     "`any`/ts-expect-error weakens type checking", "code_nontest"),
    ("debugger", HIGH, re.compile(r"^\s*debugger\s*;?\s*$|\bbreakpoint\(\)|\bpdb\.set_trace\(|\bbinding\.pry\b|\bdbg!\("),
     "Debugger statement left in", "any"),
    ("debug-print", MEDIUM,
     re.compile(r"\bconsole\.(log|debug|dir|trace)\s*\(|^\s*print\s*\(|\bfmt\.Print(ln|f)?\s*\(|\bSystem\.out\.print|\bvar_dump\s*\("),
     "Debug output left in non-test code (use the project logger)", "code_nontest"),
    ("select-star", MEDIUM, re.compile(r"(?<!EXISTS\()(?<!EXISTS \()\bSELECT\s+\*\s+FROM\b", re.I),
     "`SELECT *` - name the columns you need (stable schema contract, less I/O)", "nontest_nodoc"),
    ("sleep-in-test", MEDIUM,
     re.compile(r"\btime\.sleep\(\s*(?!0\s*\))|\bThread\.sleep\(|\btime\.Sleep\(|\bTask\.Delay\(|(?<![.\w])setTimeout\(\s*(resolve|res|r|done|next)\s*,|=>\s*setTimeout\(\s*\w+\s*,\s*\d"
                r"|\bwaitForTimeout\(|\bcy\.wait\(\s*\d|\bsleep\s+\d|\bStart-Sleep\b"),
     "Sleep/fixed delay in a test - flaky and slow; wait for the condition, or use fake timers/clocks", "test"),
    ("placeholder", MEDIUM,
     re.compile(r"\b(TODO|FIXME|XXX|HACK)\b|\bnot\s+implemented\b|NotImplementedError|unimplemented!|todo!\("
                r"|\blorem ipsum\b|\b(mock|dummy|fake|stub)(ed)?[_ -]?(data|user|users|response|value|items|api|result)s?\b"
                r"|\bsample[_ -]?data\b|\bhard-?coded\b|\bfor now\b|\btemporary (fix|hack|workaround)\b"
                r"|(?<![:.\w-])placeholder\b(?!\s*[=:\"'])|\bfallback (data|value|response)\b", re.I),
     "Placeholder/mock/TODO marker in production code - is the real implementation missing?", "code_nontest"),
]

SECRET_RULES = [
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"-----BEGIN ([A-Z ]+ )?PRIVATE KEY-----"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}"),
    re.compile(r"\bsk-(ant-|proj-|live_|test_)?[A-Za-z0-9_\-]{20,}"),
    re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}"),
    re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    re.compile(r"\b(rk|pk|sk)_live_[0-9A-Za-z]{16,}"),
    re.compile(r"eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}"),
    re.compile(r"\b[a-z][a-z0-9+.-]*://[^/\s:@'\"]+:[^@\s/'\"$]{4,}@", re.I),  # creds in URL
    re.compile(r"(?i)\b(api[_-]?key|secret|passw(or)?d|pwd|token|access[_-]?key|private[_-]?key|client[_-]?secret)"
               r"[\"']?\s*[:=]\s*[\"'][^\"'\s$<>{}]{8,}[\"']"),
]
SECRET_PLACEHOLDER_RE = re.compile(r"(?i)(x{4,}|your[_-]|example|changeme|dummy|<|\$\{|process\.env|os\.environ|getenv|redacted|\*{4,})")
ASSERT_RE = re.compile(r"\bassert\w*\b|\bexpect\s*\(|\.should\b|\bt\.(Error|Fatal|Fail)\w*\s*\(|\brequire\.\w+\(|\bself\.assert|\bverify\s*\(|\bcy\.\w+\(.*\.should")


def git(args, check=True):
    # bytes, decoded by hand: text mode would turn CRLF into LF and hide CRLF line endings
    p = subprocess.run(["git"] + args, capture_output=True)
    if check and p.returncode != 0:
        raise RuntimeError("git %s failed: %s" % (" ".join(args), p.stderr.decode("utf-8", "replace").strip()))
    return p.stdout.decode("utf-8", "replace")


def has_head():
    return subprocess.run(["git", "rev-parse", "--verify", "-q", "HEAD"], capture_output=True).returncode == 0


def is_test(path):
    return bool(TEST_PATH_RE.search(path))


class Finding(dict):
    pass


def add(findings, sev, rule, path, line, msg, snippet=""):
    findings.append(Finding(severity=sev, rule=rule, path=path, line=line, message=msg, snippet=snippet.strip()[:160]))


def parse_diff(text):
    """Yield file records: {path, old_path, status, added:[(ln,text)], removed:[(ln,text)]}."""
    files, cur, new_ln, old_ln = [], None, 0, 0
    for raw in text.split("\n"):
        cr = raw.endswith("\r")
        if cr:
            raw = raw[:-1]
        if raw.startswith("diff --git "):
            m = re.match(r"diff --git a/(.*) b/(.*)$", raw)
            cur = {"path": m.group(2) if m else raw, "old_path": m.group(1) if m else raw,
                   "status": "M", "added": [], "removed": [], "binary": False, "crlf": []}
            files.append(cur)
        elif cur is None:
            continue
        elif raw.startswith("new file mode"):
            cur["status"] = "A"
        elif raw.startswith("deleted file mode"):
            cur["status"] = "D"
        elif raw.startswith("rename from "):
            cur["status"] = "R"
        elif raw.startswith("Binary files"):
            cur["binary"] = True
        elif raw.startswith("@@"):
            m = re.match(r"@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@", raw)
            old_ln, new_ln = int(m.group(1)), int(m.group(2))
        elif raw.startswith("+++") or raw.startswith("---"):
            continue
        elif raw.startswith("+"):
            if cr:
                cur["crlf"].append(new_ln)
            cur["added"].append((new_ln, raw[1:]))
            new_ln += 1
        elif raw.startswith("-"):
            cur["removed"].append((old_ln, raw[1:]))
            old_ln += 1
        elif raw.startswith(" "):
            new_ln += 1
            old_ln += 1
    return files


def untracked_files():
    out = git(["ls-files", "--others", "--exclude-standard", "-z"])
    recs = []
    for path in [p for p in out.split("\0") if p]:
        try:
            if os.path.getsize(path) > 1_000_000:
                continue
            with open(path, encoding="utf-8", newline="") as fh:
                raw_lines = fh.read().split("\n")
        except (UnicodeDecodeError, OSError):
            continue
        if raw_lines and raw_lines[-1] == "":
            raw_lines.pop()
        crlf = [i + 1 for i, l in enumerate(raw_lines) if l.endswith("\r")]
        lines = [l[:-1] if l.endswith("\r") else l for l in raw_lines]
        recs.append({"path": path, "old_path": path, "status": "A", "binary": False, "crlf": crlf,
                     "added": [(i + 1, l) for i, l in enumerate(lines)], "removed": []})
    return recs


def read_version(spec, path):
    """spec: ('ref', name) -> git show; ('index',) -> git show :path; ('wt',) -> disk."""
    try:
        if spec[0] == "wt":
            with open(path, encoding="utf-8") as fh:
                return fh.read()
        target = ":%s" % path if spec[0] == "index" else "%s:%s" % (spec[1], path)
        p = subprocess.run(["git", "show", target], capture_output=True, text=True, errors="replace")
        return p.stdout if p.returncode == 0 else ""
    except OSError:
        return ""


def dep_names(path, text):
    name = os.path.basename(path)
    deps = set()
    if not text.strip():
        return deps
    if name == "package.json":
        try:
            data = json.loads(text)
        except ValueError:
            return deps
        for key in ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies"):
            deps |= set((data.get(key) or {}).keys())
        return deps
    if name == "libs.versions.toml":
        return set(re.findall(r"(?:module|group)\s*=\s*\"([^\"]+)\"", text))
    if name.endswith(".toml"):
        try:
            import tomllib  # py3.11+
            data = tomllib.loads(text)
        except Exception:
            data = None
        if data is not None:
            if name == "pyproject.toml":
                proj = data.get("project", {})
                items = list(proj.get("dependencies", []))
                for grp in (proj.get("optional-dependencies", {}) or {}).values():
                    items += list(grp)
                for grp in (data.get("dependency-groups", {}) or {}).values():
                    items += [g for g in grp if isinstance(g, str)]
                poetry = data.get("tool", {}).get("poetry", {})
                deps |= set(poetry.get("dependencies", {}).keys()) - {"python"}
                for grp in (poetry.get("group", {}) or {}).values():
                    deps |= set((grp.get("dependencies") or {}).keys())
                deps |= {re.split(r"[\s<>=!~\[;@]", i.strip(), maxsplit=1)[0].lower() for i in items if i.strip()}
            else:  # Cargo.toml
                for key in ("dependencies", "dev-dependencies", "build-dependencies"):
                    deps |= set((data.get(key) or {}).keys())
                for tgt in (data.get("target", {}) or {}).values():
                    for key in ("dependencies", "dev-dependencies"):
                        deps |= set((tgt.get(key) or {}).keys())
            return deps
    if re.match(r"requirements.*\.(txt|in)$", name):
        for l in text.splitlines():
            l = l.split("#", 1)[0].strip()
            if l and not l.startswith("-"):
                deps.add(re.split(r"[\s<>=!~\[;@]", l, maxsplit=1)[0].lower())
        return deps
    if name == "go.mod":
        for l in text.splitlines():
            m = re.match(r"^\s*(?:require\s+)?([\w.\-]+\.[a-z]{2,}/\S+)\s+v\d", l)
            if m:
                deps.add(m.group(1))
        return deps
    if name == "composer.json":
        try:
            data = json.loads(text)
        except ValueError:
            return deps
        for key in ("require", "require-dev"):
            deps |= {k for k in (data.get(key) or {}) if "/" in k}
        return deps
    if name == "Gemfile":
        return set(re.findall(r"^\s*gem\s+['\"]([^'\"]+)['\"]", text, re.M))
    if name.endswith((".csproj", ".fsproj", ".vbproj")) or name in ("Directory.Packages.props", "packages.config"):
        pairs = re.findall(r"<Package(?:Reference|Version)\s+(?:Include|Update)=\"([^\"]+)\"|<package\s+id=\"([^\"]+)\"", text)
        return {a or b for a, b in pairs}
    if name.endswith((".gradle", ".gradle.kts")):
        return set(re.findall(r"^\s*\w*(?:[Ii]mplementation|[Aa]pi|[Cc]ompileOnly|[Rr]untimeOnly|kapt|ksp)\s*\(?\s*['\"]([\w.\-]+:[\w.\-]+)", text, re.M))
    if name == "pubspec.yaml":
        out, section = set(), False
        for l in text.splitlines():
            if re.match(r"^(dependencies|dev_dependencies):\s*$", l):
                section = True
                continue
            if re.match(r"^\S", l):
                section = False
            m = re.match(r"^  ([a-z_][a-z0-9_]*)\s*:", l)
            if section and m and m.group(1) not in ("flutter", "sdk"):
                out.add(m.group(1))
        return out
    if name == "Package.swift":
        return set(re.findall(r"\.package\s*\(\s*(?:name:\s*\"[^\"]*\"\s*,\s*)?url:\s*\"([^\"]+)\"", text))
    return deps


DEP_FILE_RE = re.compile(r"(^|/)(package\.json|pyproject\.toml|Cargo\.toml|go\.mod|requirements[^/]*\.(txt|in)|composer\.json|Gemfile"
                         r"|[^/]+\.(csproj|fsproj|vbproj)|Directory\.Packages\.props|packages\.config|[^/]+\.gradle(\.kts)?"
                         r"|libs\.versions\.toml|pubspec\.yaml|Package\.swift)$")
JS_LOCKS = ("package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb", "bun.lock", "npm-shrinkwrap.json")
PY_LOCKS = ("poetry.lock", "uv.lock", "Pipfile.lock", "pdm.lock")


# --- override / clean / test-depth heuristics (all MEDIUM; thresholds tuned on express, flask, requests, gin, ripgrep history)
REWRITE_MIN_LINES, REWRITE_RATIO = 40, 0.6      # file-rewritten: base >= 40 lines, >= 60% deleted AND >= 60% added
SHRINK_MIN_REMOVED, SHRINK_RATIO, SHRINK_MAX_ADDED = 30, 0.5, 0.2
STYLE_EXT_RE = re.compile(r"\.(css|scss|sass|less|styl|vue|svelte|[jt]sx|html?)$", re.I)
EXPORT_RES = [  # (path regex, declaration regex with the name in the last group)
    (re.compile(r"\.([cm]?[jt]sx?|vue|svelte)$", re.I),
     re.compile(r"^\s*export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)"
                r"|^\s*(?:module\.)?exports\.([A-Za-z_$][\w$]*)\s*="))
    , (re.compile(r"\.pyi?$"), re.compile(r"^(?:async\s+def|def|class)\s+([A-Za-z]\w*)"))
    , (re.compile(r"\.go$"), re.compile(r"^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)|^type\s+([A-Z]\w*)"))
    , (re.compile(r"\.rs$"), re.compile(r"^\s*pub\s+(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|type|const|static|mod)\s+(\w+)"))
    , (re.compile(r"\.(java|cs|kt)$"), re.compile(
        r"^\s*public\s+(?:(?:static|final|abstract|sealed|partial|override|virtual|async|synchronized|readonly|data|open)\s+)*"
        r"(?:(?:class|interface|enum|record|struct|object)\s+(\w+)|[\w<>\[\],.?]+\s+(\w+)\s*\()"))
]
MODULE_EXPORTS_RE = re.compile(r"module\.exports\s*=\s*\{([^}]*)\}")
DUP_SUFFIX_RE = re.compile(r"^(.+?)(?:(?:2|New|V\d+|Copy|Old|Final)|[-_.](?:2|new|v\d+|copy|old|final|New|V\d+|Copy|Old|Final))$")
COMPONENT_EXT_RE = re.compile(r"\.(tsx|jsx|vue|svelte|swift|kt)$", re.I)
CONVENTIONAL_NAMES = {"index", "page", "layout", "route", "routes", "loading", "error", "not-found", "template", "default",
                      "head", "main", "app", "mod", "__init__", "+page", "+layout", "+server", "+error", "root", "provider",
                      "providers", "types", "constants", "styles", "config", "utils", "helpers", "contentview", "preview"}
ERROR_PATH_RE = re.compile(r"\bcatch\b|\bexcept\b|\braise\b|\bthrow\b|\brescue\b|\bErr\(|if\s+err\s*!=\s*nil|\breject\(|\bpanic!?\("
                           r"|\bfmt\.Errorf\(|\berrors\.New\(|\bon_error\b|\bonError\b")
TEST_DEF_RE = re.compile(r"^\s*(?:async\s+)?def\s+test|\b(?:it|test|describe)\s*\(|^func\s+Test|@Test\b|#\[test\]|\[(?:Fact|Test|TestMethod)\]"
                         r"|^\s*(?:it|specify|describe|context)\s+['\"]|\bfunc\s+test\w*\s*\(|^\s*test_\w+\s*\(")
INLINE_TEST_RE = re.compile(r"#\[(?:test|tokio::test|cfg\(test\))\]|^\s*test\s+\"|^\s*unittest\s*\{|^\s*>>>\s")
TEST_ASSERT_RE = re.compile(ASSERT_RE.pattern + r"|\bAssert\.|XCTAssert|XCTFail|\braises\b|toThrow|\bshould_panic\b|\bfail\(|\bmust\.|\bcheck\.|assert_")


def exported_names(path, text):
    """Names declared as exported/public by one line (basic per-language patterns; misses re-exports and multi-line)."""
    names = []
    for prx, drx in EXPORT_RES:
        if prx.search(path):
            m = drx.search(text)
            if m:
                names += [g for g in m.groups() if g]
            if prx is EXPORT_RES[0][0]:
                m = MODULE_EXPORTS_RE.search(text)
                if m:
                    names += [n.split(":")[0].strip() for n in m.group(1).split(",") if re.match(r"\s*[A-Za-z_$][\w$]*\s*(:|$)", n)]
    return [n for n in names if n and not n.startswith("_")]


def override_checks(f, old_spec, findings, tracked):
    """file-rewritten, file-shrunk, export-removed, duplicate-component for one file record."""
    path = f["path"]
    test = is_test(path)
    if f["status"] == "M" and old_spec[0] != "none" and (not DOC_EXT_RE.search(path) or STYLE_EXT_RE.search(path)):
        base_n = len(read_version(old_spec, f["old_path"]).splitlines())
        rem, add_ = len(f["removed"]), len(f["added"])
        if base_n >= REWRITE_MIN_LINES and rem >= REWRITE_RATIO * base_n and add_ >= REWRITE_RATIO * base_n:
            add(findings, MEDIUM, "file-rewritten", path, 0,
                "File mostly rewritten (-%d/+%d of %d lines): check no existing behaviour, props, comments or a11y were dropped; "
                "prefer targeted edits" % (rem, add_, base_n))
        elif rem >= SHRINK_MIN_REMOVED and base_n and rem >= SHRINK_RATIO * base_n and add_ < SHRINK_MAX_ADDED * base_n:
            add(findings, MEDIUM, "file-shrunk", path, 0,
                "File lost %d%% of its lines (-%d/+%d of %d): was this removal requested?" % (100 * rem // base_n, rem, add_, base_n))
    if f["status"] in ("M", "R") and not test and CODE_EXT_RE.search(path):
        added_text = "\n".join(t for _, t in f["added"])
        seen = set()
        for ln, text in f["removed"]:
            if "qg-allow" in text:
                continue
            for name in exported_names(path, text):
                if name in seen or re.search(r"(?<![\w$])%s(?![\w$])" % re.escape(name), added_text):
                    continue
                seen.add(name)
                refs = [p for p in git(["grep", "-lw", "--", name], check=False).split("\n") if p and p != path][:50]
                add(findings, MEDIUM, "export-removed", path, ln,
                    "Exported/public `%s` removed or renamed%s: keep an alias or update every caller"
                    % (name, " - %d other file(s) still reference it" % len(refs) if refs else ""), text)
    if f["status"] == "A":
        folder, base = os.path.split(path)
        stem, ext = os.path.splitext(base)
        m = DUP_SUFFIX_RE.match(stem)
        if m and ext and tracked is not None and (folder + "/" if folder else "") + m.group(1) + ext in tracked["paths"]:
            add(findings, MEDIUM, "duplicate-component", path, 0,
                "New `%s` next to existing `%s%s`: extend the original (optional prop/variant) or explain why a copy is needed"
                % (base, m.group(1), ext))
        elif COMPONENT_EXT_RE.search(base) and re.match(r"^[A-Z][A-Za-z0-9]*$", stem) and stem.lower() not in CONVENTIONAL_NAMES \
                and not test and tracked is not None:
            others = [p for p in tracked["by_base"].get(base, []) if p != path]
            if others:
                add(findings, MEDIUM, "duplicate-component", path, 0,
                    "New component `%s` while `%s` already exists: reuse/extend it, or rename if it is really different"
                    % (base, others[0]))


FAKE_TIMERS_RE = re.compile(r"useFakeTimers|mock\.timers|FakeTimers|freezegun|freeze_time|time-machine|vi\.advanceTimers|clock\.tick")
JS_EXT_RE = re.compile(r"\.[cm]?[jt]sx?$|\.(vue|svelte)$", re.I)
LOOP_RE = re.compile(r"^\s*for\s*\(")  # `for await (...)` and while/do (pagination, polling) are left alone on purpose
RETRY_RE = re.compile(r"attempt|retr(y|ies)|tries", re.I)
FUNC_RE = re.compile(r"=>|\bfunction\b|\basync\s*\(")
REQ_RE = re.compile(r"\brequests\.(get|post|put|patch|delete|head|options|request)\s*\(")
UNWRAP_RE = re.compile(r"\.unwrap\(\)")
INFALLIBLE_RE = re.compile(r"\bwrite(ln)?!\(.*\)\.unwrap\(\)|\.(lock|read|write)\(\)\.unwrap\(\)")  # fmt to String; lock poisoning idiom
RUST_NON_PROD_RE = re.compile(r"(^|/)(examples|benches)/|(^|/)build\.rs$")


def _consecutive(added, i, limit):
    """Added lines that directly follow added[i] (same hunk, consecutive line numbers)."""
    out, prev = [], added[i][0]
    for ln, text in added[i + 1:i + 1 + limit]:
        if ln != prev + 1:
            break
        out.append((ln, text))
        prev = ln
    return out


def multiline_checks(path, added, new_spec):
    """Cheap context checks on added lines: [(line, (rule, message), snippet)]."""
    hits = []
    if JS_EXT_RE.search(path):
        for i, (ln, text) in enumerate(added):
            if "qg-allow" in text or not LOOP_RE.search(text) or RETRY_RE.search(text):
                continue
            body, depth = [], text.count("{") - text.count("}")
            m = re.search(r"\)\s*await\b", text)  # single-statement body on the header line
            if m and depth <= 0:
                body.append((ln, text[m.start():]))
            else:
                for bln, btext in _consecutive(added, i, 40):
                    if depth <= 0 and body:
                        break
                    body.append((bln, btext))
                    depth += btext.count("{") - btext.count("}")
                    if depth <= 0:
                        break
            for bln, btext in body:
                if FUNC_RE.search(btext) or LOOP_RE.search(btext):
                    break  # nested callback or loop: stop (keeps false positives low)
                if re.search(r"\bawait\b", btext) and not re.search(r"Promise\.(all|allSettled|race|any)\b", btext) \
                        and "qg-allow" not in btext:
                    hits.append((bln, ("await-in-loop", "`await` inside a loop runs one item at a time - if iterations are independent, "
                                       "use bounded Promise.all; sequential is right for dependent steps or rate limits (then qg-allow)"), btext))
                    break
    if path.endswith(".py"):
        for i, (ln, text) in enumerate(added):
            if "qg-allow" in text or not REQ_RE.search(text) or re.match(r"\s*(#|>>>|\.\.\.)", text):
                continue
            call = text[REQ_RE.search(text).start():]
            depth = call.count("(") - call.count(")")
            for _, more in _consecutive(added, i, 15) if depth > 0 else []:
                call += more
                depth += more.count("(") - more.count(")")
                if depth <= 0:
                    break
            if "timeout" not in call:
                hits.append((ln, ("requests-no-timeout", "`requests` call without `timeout=` can hang forever (Ruff S113) - pass a timeout"), text))
    if path.endswith(".rs") and not RUST_NON_PROD_RE.search(path):
        full = read_version(new_spec, path).split("\n")
        test_from = next((n + 1 for n, l in enumerate(full) if re.match(r"\s*#\[cfg\(test\)\]", l)), None)
        for ln, text in added:
            if "qg-allow" in text or text.lstrip().startswith("//") or not UNWRAP_RE.search(text) or INFALLIBLE_RE.search(text):
                continue
            if test_from is not None and ln >= test_from:
                continue
            hits.append((ln, ("rust-unwrap", "`.unwrap()` in non-test Rust panics on error - propagate with `?` or handle it "
                                             "(clippy unwrap_used, opt in)"), text))
    return hits


def tracked_files():
    try:
        paths = set(p for p in git(["ls-files", "-z"], check=False).split("\0") if p)
    except OSError:
        return None
    by_base = {}
    for p in paths:
        by_base.setdefault(os.path.basename(p), []).append(p)
    return {"paths": paths, "by_base": by_base}


def scan(files, old_spec, new_spec, max_lines):
    findings, total = [], 0
    tracked = tracked_files() if any(f["status"] == "A" for f in files) else None
    test_changed = any(is_test(f["path"]) and not f["binary"] for f in files) or any(
        INLINE_TEST_RE.search(t) for f in files for _, t in f["added"])  # Rust/Zig/D inline tests, doctests
    for f in files:
        path = f["path"]
        if f["binary"]:
            continue
        test = is_test(path)
        if not SKIP_PATH_RE.search(path):
            total += len(f["added"]) + len(f["removed"])
        if test and f["status"] == "D":
            add(findings, HIGH, "test-deleted", path, 0, "Test file deleted - deleting tests to get green is test tampering")
        elif test and f["status"] in ("M", "R") and f["removed"]:
            add(findings, MEDIUM, "test-modified", path, 0,
                "Existing test file modified - confirm the spec changed, not that the test was bent to fit the code")
        if test and f["status"] != "D":
            rem = [l for l in f["removed"] if ASSERT_RE.search(l[1])]
            add_ = [l for l in f["added"] if ASSERT_RE.search(l[1])]
            if len(rem) > len(add_):
                ln, txt = rem[0]
                add(findings, HIGH, "assert-removed", path, ln,
                    "Net %d assertion(s) removed from tests" % (len(rem) - len(add_)), txt)
        base_name = os.path.basename(path)
        if f["status"] == "A" and base_name in JS_LOCKS + PY_LOCKS:
            group = JS_LOCKS if base_name in JS_LOCKS else PY_LOCKS
            folder = os.path.dirname(path)
            others = [g for g in group if g != base_name and os.path.exists(os.path.join(folder, g))]
            if others:
                add(findings, MEDIUM, "second-lockfile", path, 0,
                    "New %s next to existing %s - wrong package manager used? Use the one the repo already uses"
                    % (base_name, ", ".join(others)))
        if DEP_FILE_RE.search(path) and f["status"] != "D":
            old_text = "" if (old_spec[0] == "none" or f["status"] == "A") else read_version(old_spec, f["old_path"])
            new_deps = dep_names(path, read_version(new_spec, path)) - dep_names(path, old_text)
            for d in sorted(new_deps):
                add(findings, MEDIUM, "new-dependency", path, 0,
                    "New dependency `%s` - verify it exists on the registry, is maintained, and is actually needed (slopsquatting)" % d)
        if re.search(r"(^|/)\.env(\.[\w-]+)?$", path) and not re.search(r"\.(example|sample|template)$", path) and f["status"] != "D":
            add(findings, HIGH, "env-file", path, 0, ".env file added/changed in the diff - secrets must not be committed")
        if SKIP_PATH_RE.search(path):
            continue
        override_checks(f, old_spec, findings, tracked)
        is_code = bool(CODE_EXT_RE.search(path))
        if is_code and not test and not test_changed:
            hit = next(((ln, t) for ln, t in f["added"] if ERROR_PATH_RE.search(t) and "qg-allow" not in t
                        and not re.match(r"\s*(#|//|\*|/\*)", t)), None)
            if hit:
                add(findings, MEDIUM, "error-path-untested", path, hit[0],
                    "Error handling changed but no test file changed: add a test that drives this error path "
                    "(or name the existing one in the report)", hit[1])
        if test and f["status"] == "A" and is_code:
            body = "\n".join(t for _, t in f["added"])
            if TEST_DEF_RE.search(body) and not TEST_ASSERT_RE.search(body):
                add(findings, MEDIUM, "test-without-assertions", path, 0,
                    "New test file defines tests but asserts nothing (print-only tests pass whatever the code does)")
        if STYLE_EXT_RE.search(path) and not test:
            for ln, text in f["added"]:
                if "!important" in text and "qg-allow" not in text:
                    add(findings, MEDIUM, "css-important", path, ln,
                        "`!important` added: fix specificity/ordering at the source or use a variant/token instead", text)
                    break
        is_code = bool(CODE_EXT_RE.search(path))
        doc = bool(DOC_EXT_RE.search(path))
        stages = {m.lower() for _, t in f["added"] for m in re.findall(r"^\s*FROM\s+\S+.*\s+AS\s+(\S+)", t, re.I)}
        fake_timers = test and bool(FAKE_TIMERS_RE.search("\n".join(t for _, t in f["added"]) or ""))
        if test and not fake_timers and f["status"] != "A":
            fake_timers = bool(FAKE_TIMERS_RE.search(read_version(new_spec, path)))
        if is_code and not test:
            for ln, msg, snip in multiline_checks(path, f["added"], new_spec):
                add(findings, MEDIUM, msg[0], path, ln, msg[1], snip)
        if SHELL_FILE_RE.search(path) and f.get("crlf"):
            add(findings, MEDIUM, "crlf-shell-script", path, f["crlf"][0],
                "CRLF line endings in a shell script - fails with '/bin/bash^M: bad interpreter'; add `*.sh text eol=lf` to .gitattributes")
        for ln, text in f["added"]:
            if "qg-allow" in text:
                continue
            for rid, sev, rx, msg, scope in LINE_RULES:
                if scope == "test" and not test:
                    continue
                if scope == "nontest_nodoc" and (test or doc):
                    continue
                if scope == "nodoc" and doc:
                    continue
                if scope == "workflow" and not WORKFLOW_RE.search(path):
                    continue
                if scope == "dockerfile" and not DOCKERFILE_RE.search(path):
                    continue
                if scope == "yaml" and not re.search(r"\.ya?ml$", path, re.I):
                    continue
                if scope == "nontest" and test:
                    continue
                if scope == "code_nontest" and (test or not is_code):
                    continue
                if rid == "debugger" and not is_code:
                    continue
                if rid == "lint-suppress" and not (is_code or CONFIG_EXT_RE.search(path)):
                    continue  # docs may quote suppressions
                if rid == "test-skip" and not (is_code or CONFIG_EXT_RE.search(path)):
                    continue  # docs may mention `.skip` legitimately
                if rid == "debug-print" and "file=sys.std" in text:
                    continue
                if rid == "test-cmd-neutered" and os.path.basename(path) != "package.json":
                    continue
                if rid == "select-star" and not (is_code or path.lower().endswith(".sql")):
                    continue
                if rid == "sleep-in-test" and fake_timers:
                    continue
                if rid == "docker-latest":
                    m = re.match(r"^\s*FROM\s+(?:--platform=\S+\s+)?(\S+)", text, re.I)
                    if not m or "$" in m.group(1) or m.group(1).lower() in stages:
                        continue
                if rx.search(text):
                    add(findings, sev, rid, path, ln, msg, text)
            for rx in SECRET_RULES:
                m = rx.search(text)
                if m and not SECRET_PLACEHOLDER_RE.search(m.group(0)):
                    add(findings, HIGH, "possible-secret", path, ln,
                        "Possible hard-coded secret - move to env/secret manager and ROTATE it if it was ever pushed", text[:60] + "...")
                    break
        # multi-line empty catch / except-pass in consecutive added lines
        if is_code and not test:
            lines = f["added"]
            for i in range(len(lines) - 1):
                (ln, a), (_, b) = lines[i], lines[i + 1]
                if "qg-allow" in a or "qg-allow" in b:
                    continue
                if re.search(r"catch\s*(\([^)]*\))?\s*\{\s*$", a) and re.match(r"^\s*\}", b):
                    add(findings, HIGH, "empty-catch", path, ln, "Empty catch block - fail loud or handle explicitly", a + " " + b)
                elif re.match(r"^\s*except\b[^:]*:\s*$", a) and re.match(r"^\s*(pass|\.\.\.)\s*$", b):
                    add(findings, HIGH, "empty-catch", path, ln, "except: pass swallows errors", a + " " + b.strip())
    if total > max_lines:
        add(findings, MEDIUM, "large-diff", "(diff)", 0,
            "Diff is %d changed lines (> %d): review quality drops sharply; split into smaller PRs" % (total, max_lines))
    return findings


def main():
    ap = argparse.ArgumentParser(description="Flag AI-agent red flags in a git diff.")
    ap.add_argument("base", nargs="?", help="base ref to diff the working tree against (default: HEAD)")
    ap.add_argument("--staged", action="store_true", help="scan only staged changes (index vs HEAD)")
    ap.add_argument("--strict", action="store_true", help="exit 1 on MEDIUM findings too")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--max-lines", type=int, default=400)
    ap.add_argument("--exclude", action="append", default=[], help="glob of paths to skip (repeatable)")
    a = ap.parse_args()

    try:
        top = git(["rev-parse", "--show-toplevel"]).strip()
    except RuntimeError as e:
        print("scan_diff: not a git repository (%s)" % e, file=sys.stderr)
        return 2
    os.chdir(top)
    base_args = ["-U0", "--no-color", "--no-ext-diff", "-M"]
    try:
        if a.staged:
            diff = git(["diff", "--cached"] + base_args)
            old_spec, new_spec = (("ref", "HEAD") if has_head() else ("none",)), ("index",)
            files = parse_diff(diff)
        else:
            if a.base:
                git(["rev-parse", "--verify", a.base + "^{commit}"])
                diff = git(["diff", a.base] + base_args)
                old_spec = ("ref", a.base)
            elif has_head():
                diff = git(["diff", "HEAD"] + base_args)
                old_spec = ("ref", "HEAD")
            else:  # fresh repo, no commits yet
                diff = git(["diff", "--cached"] + base_args)
                old_spec = ("none",)
            new_spec = ("wt",)
            files = parse_diff(diff) + untracked_files()
    except RuntimeError as e:
        print("scan_diff: %s" % e, file=sys.stderr)
        return 2

    excludes = a.exclude + [x for x in os.environ.get("QG_SCAN_EXCLUDE", "").split(",") if x]
    # never flag this skill's own files (they contain the patterns as examples)
    skill_dir = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
    rel = os.path.relpath(skill_dir, os.path.realpath(top))
    if not rel.startswith(".."):
        excludes.append(rel.replace(os.sep, "/") + "/*")
    files = [f for f in files if not any(fnmatch.fnmatch(f["path"], g) for g in excludes)]
    findings = scan(files, old_spec, new_spec, a.max_lines)
    findings.sort(key=lambda f: (f["severity"] != HIGH, f["path"], f["line"]))
    n_high = sum(f["severity"] == HIGH for f in findings)
    n_med = len(findings) - n_high

    if a.json:
        print(json.dumps({"high": n_high, "medium": n_med, "findings": findings}, indent=2))
    else:
        if not findings:
            print("scan_diff: no red flags in %d changed file(s)." % len(files))
        for f in findings:
            loc = f["path"] + (":%d" % f["line"] if f["line"] else "")
            print("[%s] %s  (%s) %s" % (f["severity"], loc, f["rule"], f["message"]))
            if f["snippet"]:
                print("        > %s" % f["snippet"])
        if findings:
            print("\nscan_diff: %d HIGH, %d MEDIUM. HIGH blocks; MEDIUM needs a human look. "
                  "Intentional? add `qg-allow: <reason>` on that line." % (n_high, n_med))
    return 1 if n_high or (a.strict and n_med) else 0


if __name__ == "__main__":
    sys.exit(main())
