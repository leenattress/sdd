---
name: add-feature
description: Interviews the user one question at a time about a new or changed feature until it is fully understood, then codifies it as Gherkin .feature files and terms in specs/language.yml. Use when the user wants to add, specify, change or refine a feature, behaviour or rule, or says "add a feature" or "spec this".
---

# Add feature

Turn a rough feature idea into specs. Interview the user, as in `grill-me`, until there is nothing left to guess. Then write the `.feature` files and `language.yml` terms.

The output is specs only. Never touch `app/` or `tests/`, and never write `specs/design.yml`: how a feature is presented is decided with `design-ux`. When the specs are done, the user runs `align-app` to build the feature.

## Read first

Before asking anything, read:

1. `research/GHERKIN.md`, `research/SPEC_HIERARCHY.md`, `research/IMPACT_MAPPING.md` and `research/UBIQUITOUS_LANGUAGE.md`
2. `specs/impact_map.yml`, if it exists
3. `specs/language.yml`
4. the product file, every capability file, and the behaviour files of any capability the feature touches

## Interview

Ask one question at a time. Give your recommended answer with each question. If the specs can answer a question, read them instead of asking.

Work through these branches in order, and settle each one before moving on to the next:

1. **Why.** Which impact does this feature serve? If it serves none, or it is a non-goal, say so and stop unless the user changes the impact map first.
2. **Who.** Which actor is it for? Use an existing actor where one fits.
3. **Where.** Is it a new behaviour file in an existing capability, an addition to an existing file, or a new capability? Does the product file need a new rule or journey?
4. **Rules.** What business rules apply? State each as something that is true ("Titles are at most 200 characters"), not as a topic.
5. **Examples.** For each rule, go through the coverage checklist in `research/GHERKIN.md`: the happy path, boundaries, empty and blank input, effects on other items, ordering, undo, and persistence.
6. **Language.** Which domain things, specifications or commands does the feature need? Apply the test in `research/UBIQUITOUS_LANGUAGE.md`: a term must be a concept of the business domain, and one that different authors might name differently. Test and environment conditions, everyday phrases, rules and quality criteria never go in the language. Define test conditions in the description of the `Rule` that uses them. Which context owns each new word, which DDD kind is it, and how does it relate to existing terms? Does any word clash with an existing term, or appear on an `avoid` list?
7. **Quality.** Are there any non-functional requirements? Tag them `@nfr`.
8. **Conflicts.** Does any rule contradict, duplicate or weaken a rule somewhere else? Each rule is stated at one level only.

Stop when every branch is settled. Play the feature back as a short summary: rules, example titles, new terms and target files. Get the user's agreement before writing anything.

## Write

- Follow `research/GHERKIN.md` and the spec conventions in `AGENTS.md`. Each feature opens with an *As a / I want / So that* story. Group scenarios under `Rule:` blocks. Write first-person, declarative steps, with one `When` per scenario and no UI wording.
- Reuse existing step phrasings word for word. Write a new phrasing only when no existing one fits.
- Add each new concept, state or action to `specs/language.yml`, under the context of the capability that owns it, following `research/UBIQUITOUS_LANGUAGE.md`. Mark anything you coined that the user hasn't confirmed as `status: proposed`. Never define a term in a feature file, and never define the same word twice. Put quality criteria in the description of the `Rule` they belong to.
- A new capability gets its own folder, with a `<capability>.capability.feature` tagged `@capability`, and a new context in `language.yml` if it brings domain words of its own.
- If `specs/impact_map.yml` exists, list each new capability as a deliverable of the impact it serves.

## Check before finishing

- Every domain noun, state and verb in a step comes from `language.yml`, and no step uses a word from an `avoid` list.
- Each scenario has exactly one `When`, and no step mentions the UI or technology.
- No rule is repeated at two levels, and no rule conflicts with an existing one.
- Every new capability traces back to an impact, and nothing describes a non-goal.

## Report

Keep the report short:

- the files created or changed
- the rules added, with the number of scenarios under each
- the new terms and the files that own them
- any open questions the user chose to defer
- the next step: run `review-specs`, then `design-ux` if the feature adds something people see or do, then `align-app`
