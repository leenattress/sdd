---
name: review-specs
description: Reviews everything under specs/ for misalignments, including contradictions, rules repeated across levels, language problems (including entries in language.yml that aren't DDD domain terms), untestable or technically impossible requirements, broken traceability and gaps, then walks the user through each finding one at a time as a multiple-choice question (always including "leave it alone"), applies the chosen fix to the specs, and re-reviews in rounds until a full pass is clean. Use when asked to review, audit, check, lint or sanity-check the specs, before running align-app, or after a batch of spec changes.
---

# Review specs

Find every place where the specs disagree with themselves, with the language, with the framework's rules, or with what can actually be built. Then ask the user, one finding at a time, how to align each one, and apply only what they choose.

Edit nothing until the user has answered a finding, and then edit only `specs/`. Never edit `research/`, `app/` or `tests/`.

## Read first

1. `research/SPEC_HIERARCHY.md`, `research/GHERKIN.md`, `research/UBIQUITOUS_LANGUAGE.md` and `research/IMPACT_MAPPING.md`. These are the rules the specs are checked against.
2. `specs/impact_map.yml`, if it exists
3. `specs/language.yml`
4. every `.feature` file, top-down: the product file, then the capability files, then the behaviour files
5. `specs/design.yml`, if it exists

Read every file in full. A finding has to quote the specs, so never report from memory or from file names.

## What to look for

Work through each category below. For every finding, record the files and line numbers, a short quote, and why it is a problem.

### 1. Contradictions

- Two scenarios that can't both pass. For example, one rule says reopening returns a todo to Inbox, and another says it returns it to its previous status.
- A number that differs between files, such as a limit, a time or a size.
- A higher level whose intent the detail breaks. For example, the product file says "always works offline", but a behaviour needs a connection.
- Two files at the same level that disagree. `SPEC_HIERARCHY.md` treats this as a spec bug in every case.

### 2. Duplication across levels

- The same rule stated at two levels, or in two files. It will drift. Say which level should keep it.
- Scenarios that differ only by one value. These should be a `Scenario Outline`.

### 3. Language

`language.yml` is a DDD domain model, not a phrasebook. The test for every entry, from `research/UBIQUITOUS_LANGUAGE.md`: would different authors, or the AI in different sessions, use different words for this concept, or use this word with different meanings? Check in both directions.

**The language file itself.** Flag each entry that doesn't belong:

- **An everyday phrase** that any reader or LLM understands without a definition, such as "restart the app" or "organise my tasks for the day". Propose deleting it.
- **A rule or behaviour**, such as "new todos start in Inbox". Propose moving it to a scenario, or deleting it if a scenario already covers it.
- **Quality criteria or a checklist.** Propose moving it into the description of the `Rule` it belongs to.
- **A pointer to a rule** ("means the rule in …"). Propose deleting it.
- **UI or technology words**, in a term or a definition.
- **An entry missing its structure:**
  - an entry with no `term`, `context`, `kind` or `definition`;
  - a `kind` that isn't a DDD building block: `aggregate`, `entity`, `value object`, `specification`, `command`, `domain event`, `domain service` or `read model`;
  - a `context` that matches no capability folder;
  - an `avoid` entry with no `reason`;
  - a `term` or `word` that YAML reads as something other than the intended text, such as an unquoted `no` read as a boolean.
- **Test or environment language.** Flag devices, hardware profiles, network conditions, platforms, input methods, interaction counts, display settings, timings and size budgets. Propose moving each one into the description of the `Rule` that owns it.
- **A term no spec uses.**
- **The same `term` appearing twice,** even in different contexts, because the feature files share one set of steps.
- **A term with `status: proposed`.** List each one, so that a person confirms it.

**The specs against the language.** Flag each problem in steps, `Rule` names and scenario titles:

- **A domain noun, state or verb that isn't in the language.** This includes words that name a domain thing, a condition it can be in, or a canonical action. Don't flag everyday English.
- **A word from an `avoid` list**, including in the feature's story and `Rule` names.
- **Two words used for one concept**, such as "task" and "todo", or "offline" and "no connection".
- **A concept used against its relationships,** for example a todo in two lists, when the language says a todo belongs to exactly one list.

### 4. Technical impossibilities and tensions

Check whether the requirements can all be met at the same time, on the devices and conditions the specs name. Do the arithmetic where you can. Look for:

- **Budgets that fight each other.** A size, memory or start-up limit set against what the other rules demand. Examples are a bundled typeface, three platforms, or a rendering library inside a small installer.
- **Distributed-system claims with no stated mechanism.** Syncing between devices, "latest change wins" when device clocks can disagree, and "applied exactly once" over an unreliable connection.
- **Conditions that can't be measured.** A word like "immediately" or "sharp" with no threshold, or a threshold with no stated device or condition.
- **Limits that clash with rules elsewhere.** For example, "no third-party runtime dependencies" against features that need something to sync to.

Mark each finding in this category **Impossible** (it can't be met as written) or **Tension** (it can be met, but only with a choice the specs don't make). Say what would have to give.

### 5. Untestable or badly formed scenarios

Use `GHERKIN.md` as the checklist:

- a scenario with no `When`, or with more than one
- a `Then` that checks nothing observable
- an action written as a `Given`
- UI or technology wording
- conjunctive steps
- a scenario that depends on another scenario having run
- a `Rule` named as a topic instead of something that is true
- a missing *As a / I want / So that* story
- a missing `@product` or `@capability` tag, or a tag that isn't on the allowed list

### 6. Traceability

- A capability folder with no product `Rule` or journey it serves.
- A product journey whose coarse step, such as "organise my tasks for the day", isn't made up of behaviours that exist lower down.
- If the impact map exists:
  - a capability that isn't a deliverable of any impact
  - an impact with no product `Rule`
  - a scenario that describes a non-goal

### 7. Gaps

For each `Rule`, go through the coverage checklist in `GHERKIN.md`. Report only gaps where the AI would have to guess the behaviour, such as an undefined boundary, empty input, undo, or what happens to other items. Don't report gaps just to increase coverage.

### 8. Design

If `specs/design.yml` exists, check it against the rest of the specs. Its format and purpose are in `.agents/skills/design-ux/SKILL.md`.

- **A decision that adds behaviour,** such as undo, search, sorting or a confirmation that no scenario requires. Propose moving the behaviour into a feature, or deleting the decision.
- **A decision that contradicts a scenario** or an `@nfr` rule, such as an interaction limit or the modern-look criteria.
- **A technology named,** such as a framework, library or platform control.
- **A broken reference:** a job whose `actor` is not in the impact map or whose `rules` name no `Rule`; an object whose `term` or `actions` aren't in `language.yml`; a decision that `serves` a job that doesn't exist.
- **Untraced design:** a job with no `rules`, or a decision that serves no job.
- **A decision with no reason,** or a reason that is taste ("clean", "modern") rather than a job, an object's volume or a `Rule`.
- **A word on an `avoid` list** in a job or decision.
- **Proposed items.** List each `status: proposed` job, object and decision, so that a person agrees it.

## Severity

| Severity | Meaning |
|---|---|
| **Blocker** | `align-app` can't build it correctly: a contradiction, an impossibility, or a domain word with no definition |
| **Major** | It will cause drift or a wrong guess: a duplicated rule, a synonym, a word with two meanings, a rule or criteria stored in the language, a gap, a tension, or a broken trace |
| **Minor** | Style or form only, with no effect on behaviour, such as an everyday phrase in the language or an unused term |

Don't invent findings to fill a category. If a category is clean, say so in one line.

## Report

Save the report to the session folder, not the repo, and summarise it in chat before asking anything.

1. **Totals.** Count findings by severity and by category.
2. **Findings.** Give a table ordered Blocker → Major → Minor. Each row has:
   - an ID
   - the severity and category
   - the files and lines, as links
   - a short quote
   - the problem

## Resolve findings one at a time

Go through the findings in report order, Blocker → Major → Minor. Ask about **one finding per question**. Never batch findings into one question, and never move on until the user has answered.

For each finding:

1. **Show the evidence.** Give the ID, the severity, the file and line links, the quote and the problem, in two or three lines.
2. **Ask a multiple-choice question** in the harness's built-in question dialog:
   - Check your available tools for one that asks the user a question and shows choices. Examples are `ask_user`, `AskUserQuestion` and `vscode_askQuestions`; some harnesses only list it after a tool search. Use it for every question, so the user picks an option rather than typing a reply.
   - Only if the harness has no such tool, ask in chat as a numbered list and wait for the reply. Accept a number or the option's text.
   - Put the evidence from step 1 in the question's message, so the user can decide without scrolling back.
   - 2 to 4 concrete ways to align the specs. Each option is the exact spec change in a few words, such as "Keep 'todo', replace 'task' in adding_todos.feature".
   - Always add a final option: **"Leave it alone"**.
   - Put your recommended option first and mark it "(recommended)".
   - The user may type their own answer instead. Treat it as the chosen fix.
3. **Apply the answer** before asking the next question:
   - **A fix:** make the smallest change to `specs/` that carries it out, following `GHERKIN.md`, `SPEC_HIERARCHY.md` and `UBIQUITOUS_LANGUAGE.md`. Mark any term you add to `language.yml` as `status: proposed`. Show the changed lines in one line of chat.
   - **Leave it alone:** change nothing, and record the finding as accepted.
4. **Check whether the fix resolves or changes other findings.** If a later finding is now resolved, drop it and say so. If its options have changed, rewrite them before asking.

If the user asks to stop, stop at once and record every finding not yet asked about as open.

## Loop until clean

One review is a **round**. Keep running rounds until the specs are clean:

1. **Review.** Re-read every spec file in full, not just the ones that changed, and run every category in *What to look for*.
2. **Filter.** Drop findings the user has already left alone in an earlier round, so the same finding is never asked twice. Match a finding by its files, quote and problem. Do not match by ID, because IDs change between rounds. Keep a decision log in the session SQL database with the round, ID, finding, choice and status.
3. **Resolve.** If findings remain, report them as in *Report*, headed with the round number. Then ask about them one at a time as in *Resolve findings one at a time*.
4. **Repeat.** Go back to step 1.

The specs are **clean** when a full round finds nothing that hasn't already been left alone. Stop there.

If the same problem comes back three rounds in a row after being fixed, the fixes are going round in circles. Stop asking about it. Report it as **unresolved**, with what was tried in each round, and ask the user to decide it directly.

## Finish

1. **Summary.** In chat, give the number of rounds. Then list each finding as **fixed** (with the option chosen and the round), **left alone**, **unresolved** or **open**. Save the same summary to the session folder.
2. **Next step.** If the specs are clean, run `align-app`.
