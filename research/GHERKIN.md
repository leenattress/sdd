# Gherkin best practices

## Two separate checks

Every step has to pass two checks that are easy to mix up:

- **Declarative.** Does it describe *what* happens, not *how*? "I fill in the title field" fails. "I add a todo" passes.
- **Precise.** Does it name a specific thing from the domain? "I have some todos" is declarative but vague. "My list contains 500 todos" is precise.

A step can pass one check and fail the other. The aim is both. Making a step more specific with a named domain thing ("the minimum supported device") never makes it less declarative.

**The rule that matters most: one scenario describes one behaviour.**

## Structure

- **One feature per file**, named after the behaviour in snake_case: `placing_orders.feature`.
- **Feature title** is a noun phrase for the capability ("Task management"), not a test category.
- **Feature description** uses the user story form: *As a … I want … So that …*. It explains why the feature exists; it is not executed.
- **`Rule`** groups scenarios under one business rule. Name the rule as a statement that is true ("Orders over the credit limit are declined"), not a topic ("Validation").
- **`Background`** only for `Given` steps shared by *every* scenario in the file, or in the `Rule`. Keep it short. If only some scenarios need it, don't use it. Never use it to drive actions.
- **Keep files small.** Over 10–15 scenarios, split by `Rule` into separate behaviour files. Someone outside the team should be able to read a file in under 5 minutes.

## Scenario titles

A title is a one-line description of the behaviour. You should be able to understand it without reading the steps.

- Say who, what, and the outcome: "Completing a todo moves its card to Done".
- Use domain words, not UI words.
- Never write "Test X", "Check Y" or "Happy path".
- Titles are unique within a file. A duplicate title means a duplicate scenario.

## Steps

| Keyword | Purpose | Tense |
|---|---|---|
| `Given` | Context / starting state | Past or present ("my basket contains…") |
| `When` | The single action or event being specified | Present ("I place the order…") |
| `Then` | Observable outcome | "should…" |
| `And` / `But` | Continue the previous keyword | Same as previous |

- **One `When` per scenario.** Two `When`s usually means two scenarios. If a second action is part of the same behaviour, use `And` or `But` (e.g. `But I cancel before confirming`).
- **`Given` sets up state; it doesn't act.** "Given I submit the form" is really a `When`. Write the resulting state instead: "Given the order has been placed".
- **Every `Then` checks something observable.** A `Then` that only does something is not a check.
- **Prefer positive states in `Given`.** A negation such as "Given I am not logged in" usually means setup is missing. Name the state instead ("Given I am a guest"). Absence is fine when absence is the point, as in "no network connection".
- **`Given` and `Then` talk about the same things.** If the setup is about a list and the outcome is about something unrelated, the scenario is testing two behaviours, or has setup it doesn't need.
- **Each step is a full sentence.** `And` and `But` lines need their own subject and verb, so they still make sense when reused.
- **No conjunctive steps.** "Then I see X and Y" is two checks; split it into `Then` and `And`.
- **Keep scenarios short.** Aim for 3–5 steps, not counting `And`/`But`. More than 8 is a warning sign. Long scenarios usually have one of three problems:
  - UI mechanics. Fix: make the steps declarative.
  - Several behaviours in one scenario. Fix: split it.
  - Details that don't matter. Fix: remove them.
- **Granularity test.** If removing a step changes nothing about the behaviour being described, the step is too detailed.

## Declarative, not imperative

Describe *what* happens, not *how* in the UI.

- Good: `When I place the order`
- Bad: `When I click the "Checkout" button`

**Warning words.** These words in a step almost always mean it is too low-level:

| Type | Words |
|---|---|
| Widgets | button, field, form, dropdown, link, checkbox, page, screen, modal |
| Mechanics | click, navigate, fill in, type, scroll, press, select, submit |
| Implementation | request, endpoint, payload, database, table, row, file, storage, cache |

**False declarative.** Watch for steps that look declarative but aren't:
- **UI verbs given a new name.** "I submit the form" is still UI. Write "I place the order".
- **A good title over imperative steps.** Check every step on its own.
- **Parameters that hide the mechanism.** "I log in with email `<email>` and password `<password>`" still describes the form.

**The outsider test.** Show the file to someone who has never seen the app. If they need UI terms explained to follow it, it's too low-level.

**One exception: when the protocol is the behaviour.** Name a mechanism only when it is the thing being specified, for example the format of an exported file that another tool must read. The test: swap the implementation. If the scenario is still correct, the detail belongs in the scenario. If not, it's a detail of how it was built.

## Ubiquitous language

- **Words come from the domain.** Use the words a user or domain expert would use. Never use UI words or implementation words.
- **One concept, one name.** Synonyms ("task" / "item" / "todo") create false distinctions and duplicate step definitions. Pick one, and record the rejected synonyms next to the term so nobody brings them back.
- **Prefer named domain things to mechanisms.** Write "a completed todo", not "a todo with done = true".
- **Qualify words that mean different things in different capabilities.** Qualify them, or give each meaning its own context in `language.yml`. See [UBIQUITOUS_LANGUAGE.md](UBIQUITOUS_LANGUAGE.md).
- **Renaming is a refactor.** When a term changes, change it everywhere in the same change: the language file, every feature file, and the step definitions. Stale words rot the documentation.

## Data

- **Data tables** for lists or records in one step.
- **`Scenario Outline` + `Examples`** when the *same* behaviour runs with different inputs. Include boundary values (e.g. min, max, max + 1).
  - Use 3–7 rows, one per category of input that behaves differently. Don't list every combination. Exhaustive checks belong in lower-level tests.
  - Don't use an outline to merge different behaviours; write separate scenarios.
  - Don't put lists in one cell (`"a, b, c"`); use a data table instead.
- **Table cells are trimmed.** To test whitespace or empty strings, quote them in the cell (`"   "`) and leave the step placeholder unquoted.
- **Only values that matter to the behaviour.** If removing a value leaves the scenario meaningless, keep it. If not, it's an incidental detail; remove it.
- **Name the case being tested, not a magic value.** Write "a title over the maximum length", not "a title `xK9#…`". A bare ID or code means nothing to a reader.
- **Never use random data.** Use fixed, realistic, well-named values so failures can be reproduced.
- **Configuration never appears in specs:** environments, addresses, credentials and feature flags.
- **Descriptive extra columns** in `Examples` (e.g. `description`) make each row readable in reports.

## Independence

- Each scenario stands alone: no reliance on run order or state left by another scenario.
- Set all needed state in `Given`; never assume pre-existing data.
- A scenario for a later step in a flow sets up that state in its own `Given`, without re-running the earlier scenario's steps.
- Clean-up belongs in the test harness, never in a `Then`. A `Then` doesn't run if an earlier step fails.

## Non-functional requirements

Ask whether the requirement describes *what the system does*, or *measures how well it does it*:

- **Behaviour** (access denied, works offline, every action reachable by keyboard, no data lost) is a normal scenario.
- **Measurement** (start-up time, memory, size budgets) is also in our specs, because the specs are the only source of truth. Tag these `@nfr`. They run as a separate pass on a controlled harness, so a slow or noisy machine doesn't fail the main suite.

## Tags

- Tags select which scenarios to run. They never describe behaviour.
- Only use tags listed in `research/SPEC_HIERARCHY.md`. If you need a new tag, add it and its meaning there first. Unlisted tags grow out of control.
- Never commit focus tags (`@only`, `@focus`).
- Remove temporary tags (`@wip`) before the work is called done.
- Tag sparingly, and prefer tags at the `Feature` or `Rule` level.

## Step definitions

- **Thin.** A step definition translates the phrase into one or two calls to support code. The real logic lives in support code.
- **One definition per phrasing.** Two definitions for the same phrasing, or two phrasings for the same action, is a vocabulary bug. Fix it in the specs.
- **Every `Then` fails on a mismatch.** A no-op, or a hard-coded pass, hides behaviour that isn't checked.
- **Test support code directly, not the step definitions.** The feature file is already the test of the steps.

## Process

- **Specs come before code.** A behaviour change with no spec change is incomplete. Scenarios written after the code describe what was built, not what was intended.
- **Specs run against the real app,** not mocks of it. If they don't, they drift from what the app actually does while still passing.
- **Undefined steps fail the build.** Check every run for steps that have no definition.
- **People actually read the specs.** If spec changes never lead to a conversation with someone outside the team, the specs have become test scripts in Gherkin syntax.

## Coverage checklist

For each rule, consider:

- The happy path.
- Boundaries (min, max, max + 1).
- Empty and blank input.
- Effect on *other* items (does changing one affect another?).
- Ordering, where it matters.
- Undo or cancel paths.
- Persistence, where it matters.

## Anti-patterns

- UI-scripted steps ("I fill in", "I press", "I wait 2 seconds").
- Conjunctive steps doing two things (`Given I log in and add an item to my basket`).
- Assertions inside `Given` or `When`, or actions inside `Given`.
- `Then` steps that check nothing.
- One scenario testing several rules at once.
- Incidental details that the behaviour doesn't depend on.
- Magic strings and IDs.
- Scenarios that depend on another scenario having run.
- Scenarios that test implementation details (storage keys, HTTP status codes) in business specs.
- Copy-pasted scenarios differing by one value; use an outline instead.
- Outlines with every combination of inputs.
- Very large feature files covering many behaviours.
- Synonyms for the same concept.

## Where we differ from common advice

| Common advice | Our convention | Why |
|---|---|---|
| Third person ("the user …") | First person ("I …") | The app has a single user, so "I" is never unclear |
| Present-tense `Then` ("is shown") | "should …" | Existing convention. Either works; consistency matters more |
| kebab-case file names, no verbs | snake_case, named after the behaviour | Existing convention |
| Keep performance thresholds out of Gherkin | Keep them in, tagged `@nfr` | The specs are the only source of truth |

## References

- Cucumber Gherkin reference: <https://cucumber.io/docs/gherkin/reference/>
- Cucumber "Writing better Gherkin": <https://cucumber.io/docs/bdd/better-gherkin/>
- BDD knowledge base, Gherkin best practices: <https://github.com/markddavidoff/bdd-knowledge-base/tree/main/docs/gherkin/best-practices>
- *The Cucumber Book*, Wynne & Hellesøy
- *Specification by Example*, Gojko Adzic
- *Domain-Driven Design*, Eric Evans (ubiquitous language, bounded contexts)
