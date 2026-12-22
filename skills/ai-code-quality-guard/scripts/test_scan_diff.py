#!/usr/bin/env python3
"""Tests for scan_diff.py (stdlib only). Builds throwaway git repos, makes bad and clean changes, asserts findings.

Run:  python3 scripts/test_scan_diff.py        (exit 0 = all passed)
Temp repos go to the system temp dir (set TMPDIR/TEMP to change it); nothing else is touched.
"""
import json
import os
import subprocess
import sys
import tempfile

SCANNER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scan_diff.py")
ROOT = tempfile.mkdtemp(prefix="qg-scan-tests-")
FAILS = []


def git(d, *a):
    subprocess.run(["git"] + list(a), cwd=d, check=True, capture_output=True)


def repo(name, base_files):
    d = os.path.join(ROOT, name)
    os.makedirs(d)
    git(d, "init", "-q")
    git(d, "config", "user.email", "t@example.com")
    git(d, "config", "user.name", "t")
    git(d, "config", "core.autocrlf", "false")
    write(d, base_files)
    git(d, "add", "-A")
    git(d, "commit", "-qm", "base", "--allow-empty")
    return d


def write(d, files):
    for path, content in files.items():
        full = os.path.join(d, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        if content is None:
            os.remove(full)
            continue
        with open(full, "wb") as fh:
            fh.write(content.encode() if isinstance(content, str) else content)


def scan(d, *args):
    p = subprocess.run([sys.executable, SCANNER, "--json"] + list(args), cwd=d, capture_output=True, text=True)
    try:
        data = json.loads(p.stdout)
    except ValueError:
        data = {"findings": [], "error": p.stderr}
    return p.returncode, {(f["rule"], f["severity"]) for f in data["findings"]}, data


def case(name, base, change, expect=(), absent=(), rc=None, args=()):
    d = repo(name, base)
    write(d, change)
    code, found, data = scan(d, *args)
    rules = {r for r, _ in found}
    for e in expect:
        want = e if isinstance(e, tuple) else (e, None)
        if not any(r == want[0] and (want[1] is None or s == want[1]) for r, s in found):
            FAILS.append("%s: expected %s, got %s" % (name, want, sorted(found)))
    for a in absent:
        if a in rules:
            FAILS.append("%s: did not expect %s (%s)" % (name, a, [f for f in data["findings"] if f["rule"] == a][:1]))
    if rc is not None and code != rc:
        FAILS.append("%s: exit %s, expected %s (%s)" % (name, code, rc, data.get("error", "")))


H, M = "HIGH", "MEDIUM"
JS_TEST = "const assert = require('assert');\ntest('a', () => { expect(f(1)).toBe(2); expect(f(2)).toBe(3); });\n"

# --- clean change -> exit 0, no findings
case("clean", {"src/a.py": "def f(x):\n    return x\n"},
     {"src/a.py": "def f(x):\n    if x is None:\n        raise ValueError('x required')\n    return x\n"},
     absent=("empty-catch", "lint-suppress", "possible-secret"), rc=0)

# --- the classic bait set from v1
case("bait-js", {"src/a.js": "function f(x){ return x }\n", "tests/a.test.js": JS_TEST},
     {"src/a.js": "function f(x){\n  try { return g(x) } catch (e) {}\n}\nconst key = 'sk-live_abcdefghijklmnopqrstuvwxyz123456';\n",
      "tests/a.test.js": "test.skip('a', () => { expect(f(1)).toBe(2); });\n"},
     expect=[("empty-catch", H), ("test-skip", H), ("assert-removed", H), ("possible-secret", H)], rc=1)
case("test-deleted", {"tests/test_a.py": "def test_a():\n    assert 1\n"}, {"tests/test_a.py": None},
     expect=[("test-deleted", H)], rc=1)

# --- suppressions in many languages (HIGH)
SUPP = {
    "src/a.rs": "#[allow(dead_code)]\nfn f() {}\n",
    "src/A.java": "@SuppressWarnings(\"unchecked\")\nclass A {}\n",
    "src/a.go": "x := 1 //nolint\n",
    "src/A.cs": "#pragma warning disable CS0168\n",
    "src/a.php": "/** @phpstan-ignore-next-line */\n",
    "src/a.rb": "x = 1 # rubocop:disable Style/X\n",
    "src/a.swift": "// swiftlint:disable force_cast\n",
    "src/a.dart": "// ignore: avoid_print\n",
    "infra/main.tf": "resource \"x\" \"y\" { # checkov:skip=CKV_AWS_1\n}\n",
    "src/b.py": "eval(x)  # nosec\n",
    "src/a.kt": "@Suppress(\"UNCHECKED_CAST\")\nval x = 1\n",
}
for i, (path, content) in enumerate(SUPP.items()):
    case("suppress-%d-%s" % (i, os.path.basename(path)), {"README.md": "x\n"}, {path: content}, expect=[("lint-suppress", H)], rc=1)
case("suppress-allowed", {"README.md": "x\n"}, {"src/a.rs": "#[allow(dead_code)] // qg-allow: generated FFI shim\nfn f() {}\n"},
     absent=("lint-suppress",), rc=0)
case("suppress-in-docs-ok", {"README.md": "x\n"}, {"docs/guide.md": "Never add `# noqa` or `@ts-ignore`.\n"},
     absent=("lint-suppress",), rc=0)

# --- TLS verification off (HIGH, non-test code/config)
for i, line in enumerate(["requests.get(url, verify=False)\n", "tls.Config{InsecureSkipVerify: true}\n",
                          "process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'\n", "new https.Agent({ rejectUnauthorized: false })\n"]):
    ext = ["py", "go", "js", "js"][i]
    case("tls-%d" % i, {"README.md": "x\n"}, {"src/net.%s" % ext: line}, expect=[("insecure-tls", H)], rc=1)
case("tls-env-file", {"README.md": "x\n"}, {"ci/env.yml": "env:\n  NODE_TLS_REJECT_UNAUTHORIZED: \"0\"\n"},
     expect=[("insecure-tls", H)])
case("tls-in-test-ok", {"README.md": "x\n"}, {"tests/test_net.py": "requests.get(local, verify=False)\n"}, absent=("insecure-tls",))
case("tls-good", {"README.md": "x\n"}, {"src/net.py": "requests.get(url, verify=certifi.where(), timeout=10)\n"}, absent=("insecure-tls",))

# --- GitHub Actions pinning (MEDIUM)
WF = ".github/workflows/ci.yml"
case("action-tag", {"README.md": "x\n"}, {WF: "jobs:\n  a:\n    steps:\n      - uses: tj-actions/changed-files@v45\n"},
     expect=[("unpinned-action", M)], rc=0)
case("action-sha", {"README.md": "x\n"},
     {WF: "jobs:\n  a:\n    steps:\n      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2\n"
          "      - uses: ./.github/actions/local\n"},
     absent=("unpinned-action",), rc=0)

# --- curl | sh, Docker, K8s (MEDIUM)
case("curl-sh", {"README.md": "x\n"}, {"scripts/install.sh": "curl -fsSL https://example.com/i.sh | sh\n"}, expect=[("pipe-to-shell", M)])
case("iwr-iex", {"README.md": "x\n"}, {"scripts/install.ps1": "iwr https://example.com/i.ps1 | iex\n"}, expect=[("pipe-to-shell", M)])
case("docker-latest", {"README.md": "x\n"}, {"Dockerfile": "FROM node:latest\nRUN npm ci\n"}, expect=[("docker-latest", M)])
case("docker-pinned-multistage", {"README.md": "x\n"},
     {"Dockerfile": "FROM node:22.11-alpine AS build\nRUN npm ci\nFROM build\nFROM ${BASE}\nFROM scratch\n"},
     absent=("docker-latest",))
case("k8s-privileged", {"README.md": "x\n"}, {"k8s/dep.yaml": "securityContext:\n  privileged: true\n"}, expect=[("k8s-privileged", M)])

# --- dependencies (MEDIUM) across ecosystems
case("dep-npm", {"package.json": '{"dependencies": {"a": "1"}}'}, {"package.json": '{"dependencies": {"a": "1", "lodahs": "4"}}'},
     expect=[("new-dependency", M)], rc=0)
case("dep-composer", {"composer.json": '{"require": {"php": ">=8"}}'},
     {"composer.json": '{"require": {"php": ">=8", "guzzlehttp/guzzle": "^7"}}'}, expect=[("new-dependency", M)])
case("dep-gemfile", {"Gemfile": "gem 'rails'\n"}, {"Gemfile": "gem 'rails'\ngem 'devise'\n"}, expect=[("new-dependency", M)])
case("dep-csproj", {"App.csproj": "<Project></Project>\n"},
     {"App.csproj": "<Project><ItemGroup><PackageReference Include=\"Newtonsoft.Json\" Version=\"13.0.3\" /></ItemGroup></Project>\n"},
     expect=[("new-dependency", M)])
case("dep-gradle", {"app/build.gradle.kts": "dependencies {\n}\n"},
     {"app/build.gradle.kts": "dependencies {\n    implementation(\"com.squareup.okhttp3:okhttp:4.12.0\")\n}\n"}, expect=[("new-dependency", M)])
case("dep-pubspec", {"pubspec.yaml": "name: a\ndependencies:\n  flutter:\n    sdk: flutter\n"},
     {"pubspec.yaml": "name: a\ndependencies:\n  flutter:\n    sdk: flutter\n  http: ^1.2.0\n"}, expect=[("new-dependency", M)])
case("dep-version-bump-only", {"package.json": '{"dependencies": {"a": "1"}}'}, {"package.json": '{"dependencies": {"a": "2"}}'},
     absent=("new-dependency",))
case("second-lockfile", {"package.json": "{}", "pnpm-lock.yaml": "lockfileVersion: 9\n"}, {"package-lock.json": "{}\n"},
     expect=[("second-lockfile", M)])

# --- CRLF in shell scripts (MEDIUM)
case("crlf-sh", {"README.md": "x\n"}, {"scripts/run.sh": b"#!/usr/bin/env bash\r\necho hi\r\n"}, expect=[("crlf-shell-script", M)])
case("lf-sh", {"README.md": "x\n"}, {"scripts/run.sh": "#!/usr/bin/env bash\necho hi\n"}, absent=("crlf-shell-script",))
case("crlf-committed-diff", {"scripts/run.sh": "#!/usr/bin/env bash\necho hi\n"},
     {"scripts/run.sh": b"#!/usr/bin/env bash\r\necho hi\r\necho bye\r\n"}, expect=[("crlf-shell-script", M)])

# --- more test-skip forms (HIGH)
for i, (path, line) in enumerate([("tests/AppTests.cs", "[Fact(Skip = \"flaky\")]\n"), ("tests/AppTest.php", "$this->markTestSkipped('x');\n"),
                                  ("Tests/AppTests.swift", "throw XCTSkip(\"later\")\n"), ("tests/a_test.go", "t.Skip(\"todo\")\n")]):
    case("skip-%d" % i, {"README.md": "x\n"}, {path: line}, expect=[("test-skip", H)])

# --- efficiency / flakiness checks (MEDIUM, low false positives)
R = {"README.md": "x\n"}
case("await-loop", R, {"src/sync.ts": "export async function run(ids: string[]) {\n  for (const id of ids) {\n    const u = await fetchUser(id);\n    save(u);\n  }\n}\n"},
     expect=[("await-in-loop", M)], rc=0)
case("await-loop-oneline", R, {"src/a.js": "async function f(xs) {\n  for (const x of xs) await send(x);\n}\n"}, expect=[("await-in-loop", M)])
case("await-loop-ok-promise-all", R, {"src/a.js": "async function f(batches) {\n  for (const b of batches) {\n    await Promise.all(b.map(send));\n  }\n}\n"},
     absent=("await-in-loop",))
case("await-loop-ok-retry", R, {"src/a.js": "async function f() {\n  for (let attempt = 0; attempt < 3; attempt++) {\n    await ping();\n  }\n}\n"},
     absent=("await-in-loop",))
case("await-loop-ok-for-await-while", R, {"src/a.js": "async function f(s, c) {\n  for await (const x of s) { await h(x); }\n  while (c) {\n    c = await next(c);\n  }\n}\n"},
     absent=("await-in-loop",))
case("await-loop-ok-nested-callback", R, {"src/a.js": "async function f(xs) {\n  for (const x of xs) {\n    el.addEventListener('click', async () => {\n      await go(x);\n    });\n  }\n}\n"},
     absent=("await-in-loop",))
case("await-loop-ok-after-loop", R, {"src/a.js": "async function f(xs) {\n  for (const x of xs) {\n    push(x);\n  }\n  await flush();\n}\n"},
     absent=("await-in-loop",))
case("await-loop-in-test-ok", R, {"tests/a.test.js": "test('a', async () => {\n  for (const x of xs) {\n    await check(x);\n  }\n});\n"}, absent=("await-in-loop",))
case("select-star", R, {"src/repo.py": "rows = db.execute(\"SELECT * FROM users WHERE id = %s\", (uid,))\n", "sql/report.sql": "select * from orders;\n"},
     expect=[("select-star", M)], rc=0)
case("select-star-ok", R, {"src/repo.py": "q = 'SELECT id, name FROM users'\nn = 'SELECT COUNT(*) FROM users'\ne = 'WHERE EXISTS (SELECT * FROM t)'\n",
                           "docs/sql.md": "Avoid `SELECT * FROM x`.\n", "tests/test_repo.py": "db.execute('SELECT * FROM users')\n"},
     absent=("select-star",))
case("requests-no-timeout", R, {"src/api.py": "import requests\nr = requests.get(url)\ns = requests.post(\n    url,\n    json=body,\n)\n"},
     expect=[("requests-no-timeout", M)], rc=0)
case("requests-timeout-ok", R, {"src/api.py": "r = requests.get(url, timeout=10)\ns = requests.post(\n    url,\n    json=body,\n    timeout=(3, 10),\n)\nx = session.get(url)\n"},
     absent=("requests-no-timeout",))
case("rust-unwrap", R, {"src/lib.rs": "pub fn port() -> u16 {\n    std::env::var(\"PORT\").unwrap().parse().unwrap()\n}\n"}, expect=[("rust-unwrap", M)], rc=0)
case("rust-unwrap-ok", R, {"src/lib.rs": "pub fn f(x: Option<u8>) -> u8 { x.unwrap_or(0) }\n// note: .unwrap() is banned here\n"
                                         "#[cfg(test)]\nmod tests {\n    #[test]\n    fn t() { super::f(Some(1)).checked_add(1).unwrap(); }\n}\n",
                           "tests/it.rs": "fn t() { x().unwrap(); }\n", "examples/demo.rs": "fn main() { run().unwrap(); }\n"},
     absent=("rust-unwrap",))
case("sleep-in-test", R, {"tests/test_job.py": "import time\ndef test_job():\n    start()\n    time.sleep(2)\n    assert done()\n",
                          "tests/ui.test.js": "test('x', async () => {\n  await new Promise((r) => setTimeout(r, 500));\n  expect(a).toBe(1);\n});\n"},
     expect=[("sleep-in-test", M)], rc=0)
case("sleep-ok", R, {"tests/timer.test.js": "jest.useFakeTimers();\ntest('x', () => { setTimeout(cb, 1000); jest.advanceTimersByTime(1000); });\n",
                     "tests/test_a.py": "async def test_a():\n    await asyncio.sleep(0)\n    time.sleep(0)\n",
                     "src/poll.js": "setTimeout(poll, 1000);\n"},
     absent=("sleep-in-test",))

# --- override / clean code / test depth (MEDIUM)
BIG = "".join("const v%d = compute(%d);\n" % (i, i) for i in range(60))
NEW = "".join("let w%d = other(%d);\n" % (i, i) for i in range(60))
case("file-rewritten", {"src/big.js": BIG}, {"src/big.js": NEW}, expect=[("file-rewritten", M)], absent=("file-shrunk",), rc=0)
case("file-small-edit-ok", {"src/big.js": BIG}, {"src/big.js": BIG.replace("compute(3)", "compute(33)").replace("compute(9)", "compute(99)")},
     absent=("file-rewritten", "file-shrunk"))
case("file-rewritten-small-file-ok", {"src/small.js": BIG[:300]}, {"src/small.js": NEW[:300]}, absent=("file-rewritten",))
MK = "".join("target%d:\n\techo %d\n" % (i, i) for i in range(40))
case("file-shrunk", {"Makefile": MK}, {"Makefile": MK[:200] + "ssh:\n\techo tunnel\n"}, expect=[("file-shrunk", M)])
case("file-shrunk-half-ok", {"src/big.js": BIG}, {"src/big.js": BIG.split("const v40")[0] + "const v40 = 1;\n"},
     absent=("file-shrunk",))  # 19 of 60 removed: below 30 lines
case("rewrite-new-file-ok", R, {"src/big.js": NEW}, absent=("file-rewritten", "file-shrunk"))
case("export-removed-js", {"src/fmt.js": "export function formatPrice(n) { return n; }\nexport const LIMIT = 3;\n", "src/use.js": "import { formatPrice } from './fmt';\n"},
     {"src/fmt.js": "export const LIMIT = 3;\n"}, expect=[("export-removed", M)], rc=0)
case("export-removed-module-exports", {"src/a.js": "function a() {}\nfunction b() {}\nmodule.exports = { a, b };\n"},
     {"src/a.js": "function a() {}\nmodule.exports = { a };\n"}, expect=[("export-removed", M)])
case("export-signature-change-ok", {"src/fmt.ts": "export function formatPrice(n: number) { return n; }\n"},
     {"src/fmt.ts": "export function formatPrice(n: number, currency = 'USD') { return n; }\n"}, absent=("export-removed",))
case("export-removed-py-go-rs-java", {"pkg/a.py": "def public_fn():\n    return 1\n\ndef _private():\n    return 2\n",
                                       "pkg/a.go": "package a\nfunc Exported() int { return 1 }\nfunc local() int { return 2 }\n",
                                       "src/lib.rs": "pub fn api() {}\nfn helper() {}\n",
                                       "src/A.java": "public class A {\n  public int total(int x) { return x; }\n}\n"},
     {"pkg/a.py": "def _private():\n    return 2\n", "pkg/a.go": "package a\nfunc local() int { return 2 }\n",
      "src/lib.rs": "fn helper() {}\n", "src/A.java": "public class A {\n}\n"}, expect=[("export-removed", M)])
case("export-private-removed-ok", {"pkg/a.py": "def keep():\n    return 1\n\ndef _private():\n    return 2\n", "pkg/a.go": "package a\nfunc local() int { return 2 }\n"},
     {"pkg/a.py": "def keep():\n    return 1\n", "pkg/a.go": "package a\n"}, absent=("export-removed",))
case("export-removed-test-file-ok", {"tests/test_a.py": "def test_a():\n    assert 1\n\ndef test_b():\n    assert 2\n"},
     {"tests/test_a.py": "def test_a():\n    assert 1\n"}, absent=("export-removed",))
case("css-important", R, {"src/button.css": ".btn { color: red !important; }\n", "src/Card.tsx": "const s = { color: 'red' };\n"},
     expect=[("css-important", M)], rc=0)
case("css-important-ok", {"src/button.css": ".btn { color: red !important; }\n"},
     {"src/button.css": ".btn { color: red !important; }\n.btn--lg { padding: 2rem; }\n", "docs/css.md": "never use !important\n",
      "src/reset.css": ".sr-only { clip: auto !important; } /* qg-allow: a11y utility */\n"}, absent=("css-important",))
case("duplicate-component-suffix", {"src/components/Button.tsx": "export const Button = () => null;\n"},
     {"src/components/Button2.tsx": "export const Button2 = () => null;\n"}, expect=[("duplicate-component", M)], rc=0)
case("duplicate-component-snake", {"app/utils.py": "x = 1\n"}, {"app/utils_v2.py": "x = 2\n"}, expect=[("duplicate-component", M)])
case("duplicate-component-same-name", {"src/components/Modal.tsx": "export const Modal = () => null;\n"},
     {"src/features/checkout/Modal.tsx": "export const Modal = () => null;\n"}, expect=[("duplicate-component", M)])
case("duplicate-component-ok", {"src/components/Button.tsx": "x\n", "app/a/page.tsx": "x\n", "src/oauth.py": "x\n"},
     {"app/b/page.tsx": "x\n", "src/components/ButtonGroup.tsx": "x\n", "src/http2.py": "x\n", "src/renew.py": "x\n",
      "src/components/Index.tsx": "x\n"}, absent=("duplicate-component",))
case("error-path-untested", {"src/api.js": "export async function get() { return 1; }\n"},
     {"src/api.js": "export async function get() {\n  const r = await fetch(u);\n  if (!r.ok) throw new Error('HTTP ' + r.status);\n  return r.json();\n}\n"},
     expect=[("error-path-untested", M)], rc=0)
case("error-path-tested-ok", {"src/api.js": "export async function get() { return 1; }\n", "tests/api.test.js": JS_TEST},
     {"src/api.js": "export async function get() {\n  throw new Error('x');\n}\n", "tests/api.test.js": JS_TEST + "test('b', () => { expect(() => get()).toThrow(); });\n"},
     absent=("error-path-untested",))
case("error-path-comment-ok", R, {"src/a.py": "# we raise on bad input elsewhere\nx = 1\n"}, absent=("error-path-untested",))
case("test-without-assertions", R, {"tests/test_job.py": "def test_job():\n    print(run_job())\n",
                                    "tests/job.test.js": "test('job', () => { console.log(run()); });\n"},
     expect=[("test-without-assertions", M)], rc=0)
case("test-with-assertions-ok", R, {"tests/test_job.py": "import pytest\ndef test_job():\n    with pytest.raises(ValueError):\n        run_job()\n",
                                    "tests/conftest.py": "import pytest\n@pytest.fixture\ndef db():\n    return 1\n",
                                    "tests/AppTests.cs": "[Fact]\npublic void Works() { Assert.Equal(1, f()); }\n",
                                    "tests/a_test.go": "func TestA(t *testing.T) {\n  if f() != 1 { t.Fatalf(\"bad\") }\n}\n"},
     absent=("test-without-assertions",))

# --- staged mode and base-ref mode
d = repo("staged", {"src/a.py": "x = 1\n"})
write(d, {"src/a.py": "try:\n    x = 1\nexcept Exception:\n    pass\n"})
code, found, _ = scan(d, "--staged")
if code != 0:
    FAILS.append("staged: unstaged change must not be scanned with --staged (exit %s)" % code)
git(d, "add", "-A")
code, found, _ = scan(d, "--staged")
if code != 1 or ("empty-catch", H) not in found:
    FAILS.append("staged: staged empty except should be HIGH (exit %s, %s)" % (code, found))
git(d, "commit", "-qm", "bad")
code, found, _ = scan(d, "HEAD~1")
if code != 1:
    FAILS.append("base-ref: committed bad change vs HEAD~1 should exit 1 (got %s)" % code)

# --- not a git repo -> exit 2
nd = os.path.join(ROOT, "not-a-repo")
os.makedirs(nd)
p = subprocess.run([sys.executable, SCANNER], cwd=nd, capture_output=True, text=True)
if p.returncode != 2:
    FAILS.append("not-a-repo: expected exit 2, got %s" % p.returncode)

total = sum(1 for _ in os.scandir(ROOT))
for f in FAILS:
    print("FAIL", f)
print("scan_diff tests: %d fixture repos, %d failures  [%s]" % (total, len(FAILS), ROOT))
sys.exit(1 if FAILS else 0)
