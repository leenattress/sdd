---
name: align-app
description: Builds or updates the application so it matches the Gherkin specs exactly, no more and no less. If there is no app yet, bootstraps one by asking the user, one question at a time, every technical question the specs leave open. Reads specs top-down, runs them as acceptance tests, and iterates until every scenario passes and no unspecified behaviour remains. Use when asked to generate, regenerate, build, bootstrap, align, sync or fix the app against the specs, or after any change under specs/.
---

# Align app

Make the code match `specs/` exactly. The specs are the only source of truth: every behaviour the app has must be required by a scenario, and every scenario must pass.

## Ground rules

- **Never edit `specs/` or `research/`.** If a spec is wrong, ambiguous or contradictory, stop that item and report it (see *Spec issues*). Do not work around it in code.
- **No more:** no feature, option, setting, UI element, error message, endpoint or dependency that a scenario does not require. No scaffolding "for later".
- **No less:** every scenario in every level must be implemented and must pass.
- **Never weaken a test to make it pass.** Step definitions check what the step says, through the app's public surface (what a user or another device would see), never through internal state or mocks of the app itself.
- **Use the ubiquitous language exactly.** `specs/language.yml` is the domain model: domain language, not test language. Build the code's domain model from its terms, kinds and relationships. Test and environment conditions, such as a poor connection or the minimum supported device, are defined in the description of the `Rule` that uses them. Harnesses take their numbers from there, never from copies.
- **Precedence** (from `research/SPEC_HIERARCHY.md`): detailed behaviour files win on exact behaviour. Product and capability files win on intent and anything the detail leaves open. If two files at the same level disagree, that is a spec issue.
- **Presentation follows `specs/design.yml`.** Its imperatives say how the app looks, what each screen holds and where, which controls show when, and the steps for every action. Never edit it, and never use it to justify behaviour. The feature files win over it, and it wins over your own taste.

## Layout this skill owns

| Path | Contents |
|---|---|
| `app/` | Application source |
| `tests/` | Step definitions and test harness that run `specs/**/*.feature` |
| `app/STACK.md` | The stack decisions the user chose, the constraints each one satisfies, and the exact build, run, full-test and single-scenario commands |

Create these if missing. Never put application code anywhere else.

## Workflow

### 1. Read top-down

Read, in order, without skipping:

1. `specs/language.yml`
2. `specs/*.product.feature`
3. every `specs/**/*.capability.feature`
4. every other `specs/**/*.feature`
5. `specs/design.yml`, then every screenshot in `specs/design/approved/`
6. `app/STACK.md`, `app/` and `tests/` if they exist

Build a **scenario inventory**: one row per scenario (and per `Examples` row) with file, rule, scenario name, level, and status `missing | failing | passing | unverifiable`. Keep it in the session SQL database, not in the repo.

### 2. Bootstrap or confirm the stack

**If `app/STACK.md` exists**, keep its choices unless a spec now rules them out. Changing stack is a full regeneration and must be justified against specific scenarios. Go to step 3.

**If it doesn't exist, there is no app yet, so bootstrap one.** Make no technical choice yourself. Ask the user.

1. **Derive constraints.** List every constraint the specs place on technology, each with the `@nfr` rule or scenario it comes from. Examples include platforms, runtime dependencies, size and memory budgets, start-up time, offline use, sync between devices, input methods, appearance and accessibility.
2. **List the open decisions.** These are technical questions the specs leave open. Typical ones:
   - programming language and runtime
   - UI approach
   - local storage
   - sync mechanism and what devices sync through
   - how the app is packaged and installed on each platform
   - test runner and step-definition language
   - how each `@nfr` harness measures its condition
   Drop any decision the specs already settle, and any the chosen answers make irrelevant.
3. **Ask one question at a time** with the ask-user tool, most fundamental first, because the language and runtime constrain everything after them:
   - Give 2 to 4 options, each with a one-line trade-off against the constraints. Put your recommended option first and mark it "(recommended)".
   - Leave out any option that breaks a constraint. If no option can meet every constraint, say which rule forces the conflict. Treat it as a spec issue and stop bootstrapping.
   - The user may type their own answer. If it breaks a constraint, say which one and ask again.
   - Before each question, re-check the remaining decisions against the answers so far.
4. **Separate behaviour from technology.** If a question turns out to be about what the app *does*, it is not a stack decision. Examples are what happens on a sync conflict, or what a todo shows. Record it as a spec issue for `review-specs` or `add-feature`. Never settle it in `STACK.md` or in code.
5. **Write `app/STACK.md`** with:
   - each decision, the answer, and the constraints it satisfies
   - the build, run, test-all and run-one-scenario commands
   Show it to the user, and continue only once they confirm it.

In either case, the test runner must execute the `.feature` files directly. Never hand-translate scenarios into other test files.

### 2b. Confirm the design

Before writing or changing any UI, check that `specs/design.yml` covers it:

- If it has no screens or flows, run the `design-ux` skill now, and continue only once it is done.
- If the specs now name an action with no flow, or need a screen that isn't there, run `design-ux` for that gap.
- Build every screen and flow as written. Imperatives with `status: proposed` can be built, but list them in the final report as unconfirmed.
- Each flow's steps are its interaction count: the built app must take no more steps than the flow lists.
- An imperative that contradicts a scenario, or that needs behaviour no scenario requires, is a design issue. Build the scenario, skip the imperative, and report it.

### 3. Make every scenario executable

- Write step definitions in `tests/` for every step. Reuse one definition per phrasing; using the ubiquitous language exactly should make this possible.
- Steps for quality rules (network conditions, device profiles, timings, sizes, line counts, dependencies, input methods, window sizes) must measure the real thing with a harness, such as network throttling, CPU and memory limits, window sizes and display scaling, keyboard-only and screen-reader navigation, or counting the built output.
- If a step truly cannot be automated in this environment, mark the scenario `unverifiable` with the reason. Never make it pass with a no-op or a hard-coded value.
- Run the full suite and record a baseline. Anything failing because code is missing is expected at this point.

### 4. Iterate: red → green, one rule at a time

Order: product journeys need capabilities, so work bottom-up. Do behaviour files first, then capability rules, then product journeys.

For each failing scenario:

1. Run only that scenario using the single-scenario command.
2. Write the **smallest** code that makes it pass without breaking any other passing scenario.
3. Re-run that scenario, then the whole file.
4. Update the inventory.

After each feature file goes green, run the **full suite**. Cross-cutting capabilities (offline, compatibility, simplicity) are easy to break with task changes.

### 5. Remove anything unspecified

When everything that can pass is passing:

- Check coverage while running the full suite. Delete any code no scenario exercises, unless it is required plumbing for exercised code (entry point, build config).
- Look for behaviour no scenario asks for: extra UI, messages, settings, validation, sorting, animations, telemetry. Remove it, even if it is harmless or "nice". Presentation that an imperative in `specs/design.yml` requires is not extra, but it never makes behaviour allowed.
- Remove any dependency that is not needed.
- Re-run the full suite after removals.

### 6. Converge

Repeat steps 3–5 until a full pass changes nothing: every scenario is `passing` or `unverifiable`, nothing was removed, and nothing was added. Stop early only for spec issues that block progress.

- If a scenario uses a domain noun, state or verb that isn't in `language.yml`, a word from an `avoid` list, or a concept in a way its relationships forbid, that is a spec issue. A term with `status: proposed` can be built, but list it in the final report as unconfirmed.

## Spec issues

When a scenario is ambiguous, contradictory, impossible to satisfy alongside another, or uses an undefined term:

- Do not guess. Skip that scenario and continue with the rest.
- Record: file, scenario, the exact problem, and a proposed spec wording (wording only, not code).
- Report all spec issues at the end so the user can fix the spec and re-run this skill.

## Final report

Keep it short:

- Scenario counts: passing / failing / unverifiable / blocked by spec issue, per level.
- Unverifiable scenarios with the reason for each.
- Spec issues with proposed wording.
- Design imperatives built while still `proposed`, and design issues (imperatives skipped, and why).
- Anything removed in step 5.
- Commands from `app/STACK.md` to build, run, and run one scenario.

## Done means

- Every scenario passes, or is listed as unverifiable or blocked with a reason.
- Every screen and flow follows `specs/design.yml`, or the report says why not.
- Screenshots of the built app match every screenshot in `specs/design/approved/` at the same screen, appearance and size. Any visible difference is shown to the user side by side, and the app is not done until they approve the new one (they move it into `approved/`) or it is fixed. Never write to `approved/` yourself.
- No code, dependency or behaviour exists that no scenario requires.
- `app/STACK.md` is accurate, and a clean checkout builds and passes using only its commands.
