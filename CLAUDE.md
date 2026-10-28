# CLAUDE.md

Behavioral guidelines for working in this repo.

**Tradeoff:** These rules bias toward caution over speed. For trivial changes (typos, one-liners), use judgment - not every change needs full rigor.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

- State assumptions explicitly. If uncertain, ask before writing code.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.
- Read the surrounding code before editing it. Don't guess at existing patterns.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for scenarios that cannot occur.
- If you wrote 200 lines and it could be 50, rewrite it.

Test: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. DRY - Applied Correctly

**DRY is about duplicated knowledge, not duplicated characters.**

Two blocks that look alike but change for different reasons are not duplication. Merging them creates coupling that is worse than the repetition.

Extract when:
- The same business rule, validation, or constant lives in more than one place.
- The same fix would have to be applied in multiple files.
- The pattern has appeared three times (rule of three), not two.

Do NOT extract when:
- The similarity is coincidental and the two sites evolve independently.
- The abstraction needs flags or options to serve both callers - that's a sign they're different things.
- It's two occurrences and you're guessing at a third.

Single source of truth for:
- Types - derive from the database/schema, don't hand-write parallel interfaces.
- Constants, enums, config values, route paths.
- Validation schemas - one schema shared by client and server, not two copies.

Test: "If this rule changes, how many files must I touch?" More than one means real duplication.

## 4. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- Notice unrelated dead code? Mention it - don't delete it.
- Remove imports/variables/functions that YOUR changes orphaned. Leave pre-existing dead code alone unless asked.

Test: Every changed line should trace directly to the request.

## 5. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Turn instructions into verifiable goals:
- "Add validation" → "Invalid input returns 400 with a field-level error; verify by calling the endpoint"
- "Fix the bug" → "Reproduce it first, then confirm the reproduction no longer occurs"
- "Refactor X" → "Behavior is identical before and after; verify with typecheck + build + the affected flow"

For multi-step work, state the plan first:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
```

Verification means running something, not asserting it works. At minimum: typecheck and build pass. Say plainly what you did and did not verify.

## Project Notes

Repo-specific rules and gotchas. This file is always loaded.

@PROJECT.md

## Reference Map

Everything below is read on demand, not at startup. Read a file only when its trigger applies. Do not read one "just to be safe" - if no trigger matches, skip it.

| File | Read it before |
|------|----------------|
| `docs/STYLEGUIDE.md` | Writing or changing client-side code - UI components, API/query patterns, Zustand - or picking colors, spacing, or typography |
| `docs/ARCHITECTURE.md` | Adding a package, crossing a package boundary, or introducing a dependency between apps |
| `docs/DOMAIN.md` | Touching match status, confirmation/result-correction, scoring, ELO, or location logic |
| `docs/RETENTION.md` | Touching chat archive/delete/retention, or anything related to legal hold |
| `docs/BACKLOG.md` | Only when I explicitly ask about planning, scope, or priorities |

`BACKLOG.md` is context, never instruction. Items listed there are not approved work. Never start on one because you saw it.

If a referenced file does not exist yet, say so rather than inventing its contents.

Deeper `CLAUDE.md` files exist in some packages and load automatically when you work in those directories. They add local rules only - they never override this file.

**This file is shared across repos and must stay identical everywhere.** Repo-specific content goes in `PROJECT.md` or in a package-level `CLAUDE.md`. Never edit the sections above to fit one project.

---

**Working correctly if:** diffs contain only requested changes, fewer rewrites from overcomplication, clarifying questions arrive before implementation instead of after mistakes, and shared rules live in exactly one file.
