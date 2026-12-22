# JavaScript / TypeScript (Node, React, Next.js, Vue)

## Frequent AI mistakes
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Pages-Router code in Next.js `app/` (`next/router`, `getServerSideProps`, `next/head`) | `next/navigation`, async Server Components, `export const metadata` | `next build`; ESLint `no-restricted-imports` for `next/router`/`next/head` under `app/**` |
| Legacy `.eslintrc*` (removed in ESLint v10, silently ignored) | `eslint.config.js` flat config | `npx eslint --print-config <file>` is non-empty |
| Floating promises, `forEach(async ...)` | `await Promise.all(items.map(...))` (bounded) / `for...of` | `@typescript-eslint/no-floating-promises`, `no-misused-promises` |
| `as`/`any` casts hiding bad data | runtime schema (zod/valibot) at the boundary, `unknown` + narrowing | `tsc --noEmit` with `strict`; `no-explicit-any`, `no-unsafe-*` |
| Removed/deprecated APIs (`ReactDOM.render`, `new Buffer`, Vue 2 APIs in Vue 3) | current API of the installed major | `@typescript-eslint/no-deprecated`; `eslint-plugin-vue` `vue/no-deprecated-*` |
| Hooks misuse (missing deps, conditional hooks, setState in effect) | rules of hooks | `react-hooks/exhaustive-deps`, `rules-of-hooks`, `set-state-in-effect` (plugin 7.0) |
| `npm install` in a pnpm/yarn/bun repo -> second lockfile | the manager from the lockfile / `packageManager` | `scan_diff` second-lockfile; CI `pnpm i --frozen-lockfile` / `npm ci` / `yarn install --immutable` |
| ESM/CJS mix (`require` in `"type":"module"`, `__dirname` in ESM) | `import`, `import.meta.dirname` (Node >= 20.11) | run `node`; `tsc` with `module: nodenext` |
| Monorepo: install/test from root, dep added to root | `pnpm --filter`, `turbo --filter`, `nx affected` | `syncpack`/`manypkg check`, `knip` |
| moment/lodash/axios added for a one-liner | `Intl`, `Date` helpers already in repo, native `fetch`, array methods | manifest diff; bundle size |

## Idiom table (verified IDs; ESLint core unless prefixed)
| AI pattern -> idiomatic | Rule |
|---|---|
| `var`, never-reassigned `let` -> `const` | `no-var`, `prefer-const` |
| `==` -> `===` | `eqeqeq` |
| `await` in a loop over independent items -> bounded `Promise.all` | `no-await-in-loop` (keep sequential for dependent steps, rate limits) |
| `new Promise(async ...)` | `no-async-promise-executor` |
| `return await x` | `no-return-await` is **deprecated (v8.46)**; use `@typescript-eslint/return-await` |
| `obj.hasOwnProperty(k)` -> `Object.hasOwn` | `no-prototype-builtins`, `prefer-object-has-own` |
| `.map` for side effects / callback without return | `array-callback-return` |
| `try{}catch(e){throw e}` | `no-useless-catch` |
| `x!` non-null assertions | `@typescript-eslint/no-non-null-assertion` |
| redundant guards/casts | `no-unnecessary-condition`, `no-unnecessary-type-assertion` |
| `throw 'msg'` | `@typescript-eslint/only-throw-error` |
| `x \|\| default` on nullable; `a && a.b` | `prefer-nullish-coalescing`, `prefer-optional-chain` (stylistic-type-checked) |
| `.filter()[0]`, `indexOf !== -1`, index loops | `prefer-find`, `prefer-includes`, `prefer-for-of` (stylistic-type-checked) |
| non-exhaustive `switch` on a union | `switch-exhaustiveness-check` (**opt in**, not in strict-type-checked) |

`no-floating-promises`, `no-misused-promises`, `await-thenable`, `no-explicit-any`, `no-unsafe-*`, `no-deprecated` are in typescript-eslint `strict-type-checked`.

## Performance
`await` in loops, sync `fs` in handlers, unbounded `Promise.all` (use `p-limit`), re-renders from new props each render, whole-library imports. See [../performance.md](../performance.md).
