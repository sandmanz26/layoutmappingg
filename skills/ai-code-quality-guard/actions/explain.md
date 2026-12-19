# Action: explain (and the `teach` modifier)

**When:** "explain", "why does…", "what does this do", "I don't understand", onboarding to a codebase, or after the agent produced code the user must own.
**Inputs:** a file, function, diff, error, or concept; the user's current understanding if they say it.
**Rule:** explaining is read-only. Do not edit files, create files, or "fix while explaining". End with an offer, not an action.

## Steps
```
- [ ] 1. Read the actual code (and the installed library source/docs if a library is involved).
         Never explain from memory of "how this library usually works".
- [ ] 2. Answer the question first in 1-3 sentences, plain words, pointing to file:line.
- [ ] 3. Then: what it does -> why it is built this way -> how it can fail (inputs, errors, edge cases).
- [ ] 4. If you ran something to confirm (a one-off script, REPL, test) say so and quote the output;
         run it without writing into the repo.
- [ ] 5. For a diff: explain each hunk in plain language - what changed, why, what could break.
- [ ] 6. Offer the next step ("I can fix this - want me to?"); do not do it unasked.
```

## Teach modifier
Use when the user says "teach me", "I'm learning", "help me understand", or adds `teach` to any action (`debug, teach me`; `review teach`). Goal: the user can do it next time without the agent.
- **Predict before run:** before each command or experiment, ask the user what they expect to happen; then run it and compare.
- **Small steps, user drives:** give the next step or a hint, not the whole solution; let the user write the key lines when practical. No large code dumps.
- **Explain the diff:** after any change, walk through it in plain words; name the concept (e.g. "floating promise", "IDOR", "N+1 query").
- **Check understanding:** finish with 2-3 short questions (e.g. "what would happen if the API returns 500?", "why does this test fail without the fix?"). Give answers only after the user tries.
- **Pointers:** 1-2 things to read (the exact file, official doc page for the installed version).
- All core rules still apply - teaching never relaxes evidence, tests or scope.

## Output format
```
Short answer: ...  (file:line)
How it works: ...
How it can fail: ...
(Teach) Before I run X, what do you expect?   /   Check questions: 1. ... 2. ...
Next step (offer): ...
```

## Level notes
- **Junior:** the strongest predictor of actually learning with AI is *generation then comprehension* - asking for explanation and checking understanding instead of delegating. Use `teach` on real tickets, not only toy exercises.
- **Senior:** use `explain` in unfamiliar code or a new framework version before changing it; it surfaces version assumptions early.
- **Lead:** pair juniors with `teach` on part of their tickets; it keeps AI from replacing the debugging practice they need.
