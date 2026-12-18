# Spec-driven development

This is a framework for describing a system so an AI can build it, and so the same description proves the result is right.

The framework is the actual product here. The todo app in `specs/` is just a worked example to exercise it.

> 🚧 Status: theory mode. The framework is still being designed and we haven't generated an app yet, so none of this has been proven in practice.

## The idea

An AI fills every gap in a description with a guess. I want to leave as few gaps as possible, and make the ones that are left easy to spot 🔍

- The specs are the single source of truth. Code gets generated from them and nobody edits it by hand, if you want to change behaviour you change the spec and regenerate.
- The specs are the tests. The same files run as the acceptance tests for the generated app, so if a behaviour has no scenario it doesnt exist.
- The specs dont care about technology. They never name a language, framework, storage or UI control, picking the tech is part of the build step.

## What we borrowed

Theres no single framework out there that covers everything an AI needs, from why the system exists down to exact edge cases. So this one pulls together established methods, one per question:

| Question | Borrowed from | Where it lives | Notes |
|---|---|---|---|
| Why are we building it? | _Impact Mapping_ (Gojko Adzic) | `specs/impact_map.yml` | [research/IMPACT_MAPPING.md](research/IMPACT_MAPPING.md) |
| How do we measure the goal and the quality targets? | _Planguage_ (Tom Gilb) | Numbers in `@nfr` rule descriptions and scenarios, the goal in the impact map | Scale, meter and target |
| Who is it for, and what do they want? | User stories / _Jobs-to-be-Done_ | As a / I want / So that at the top of each feature | |
| What does it do, from coarse to fine? | Zoom levels, like the _C4 model_ | Product -> capability -> behaviour files | [research/SPEC_HIERARCHY.md](research/SPEC_HIERARCHY.md) |
| Which rules apply, with examples? | _BDD_, _Specification by Example_, Gherkin | `specs/**/*.feature` | [research/GHERKIN.md](research/GHERKIN.md) |
| What do the words mean? | Ubiquitous language, bounded contexts and building blocks (_Domain-Driven Design_), plus _UbiLang_'s AI-aware status and rejected words | `specs/language.yml` | [research/UBIQUITOUS_LANGUAGE.md](research/UBIQUITOUS_LANGUAGE.md) |
| How should it be presented? | _Jobs-to-be-Done_ and _Object-Oriented UX_ (Sophia Prater) to work out what matters, then imperatives for the look, each screen and each action's flow, with the options rejected | `specs/design.yml` | [design-ux](.agents/skills/design-ux/SKILL.md) |
| How good does it need to be? | _ISO/IEC 25010_ quality characteristics | `@nfr` scenarios | Used as a checklist for missing capabilities |
| Is it right? | Acceptance testing (Cucumber) | The feature files, run against the real app | Run by `align-app` |

On top of that the framework adds the bits that glue these together:

- One rule, one level. Each rule is stated at exactly one level of the hierarchy so we dont end up with two copies drifting apart.
- Precedence. For exact behaviour the more detailed level wins, for intent and anything the detail leaves open the higher level wins.
- Traceability.
  - Goal -> impact -> capability -> behaviour -> scenario -> code
  - ❌ Code that no scenario needs gets deleted
  - ❌ A feature that doesnt serve an impact doesnt get built

## How work flows

```mermaid
flowchart LR
  Idea --> Add[add-feature]
  Add --> Specs[specs]
  Specs --> Review[review-specs]
  Review --> Specs
  Specs --> Design[design-ux]
  Design --> Specs
  Specs --> Align[align-app]
  Align --> App[app + tests]
```

You bring an idea, `add-feature` interviews you and writes it into the specs, `review-specs` finds misalignments and fixes them in the specs, `design-ux` works out with you how it should be presented, then `align-app` builds until every scenario passes and nothing extra exists.

| Skill | Does | Touches |
|---|---|---|
| [add-feature](.agents/skills/add-feature/SKILL.md) | Interviews you one question at a time, then writes `.feature` files and language terms | `specs/` only |
| [review-specs](.agents/skills/review-specs/SKILL.md) | Finds contradictions, duplication, language problems, impossible requirements, broken traceability and gaps, then asks you one finding at a time how to fix it (or leave it alone), and keeps re-reviewing in rounds until its clean | `specs/` only, and only what you choose |
| [design-ux](.agents/skills/design-ux/SKILL.md) | Works out the jobs people come to do and how much of each thing there is, shows you 2–3 really different concepts, then writes the look, screens and step-by-step flows as imperatives, asking you one problem at a time. Keeps the options you rejected | `specs/design.yml` only |
| [align-app](.agents/skills/align-app/SKILL.md) | Generates or updates the app until it matches the specs, no more and no less. If theres no app yet it asks you the stack questions the specs leave open first | `app/` and `tests/` only |

## Layout

```
.agents/skills/         AI skills: add-feature, review-specs, design-ux, align-app
AGENTS.md               Instructions every AI agent reads
editor/                 Browse the specs as one tree, from goal down to scenarios, and edit the design
research/               How the framework works and why
specs/
  impact_map.yml                why: goal, actors, impacts, non-goals
  language.yml                  domain language (DDD): one flat list of terms
  design.yml                    presentation: look, screens and flows, as imperatives
  todo_app.product.feature      goals and journeys
  <capability>/
    <capability>.capability.feature
    <behaviour>.feature
app/                    generated; doesn't exist yet
tests/                  generated; doesn't exist yet
```

## Reading order

Read the specs top-down, whether you're a person or generating code:

1. Impact map
2. Language
3. Product file
4. Capability files
5. Behaviour files
6. Design

Building goes the other way though. Behaviour scenarios pass first, then capability rules, then product journeys.

## Where the pieces dont fit cleanly yet

Bolting methods together leaves seams, these are the ones we know about 🧵

- Some words still aren't settled.
  - "task" is used for "todo" in the product file and some steps, and its on the `avoid` list
  - "offline" and "no connection" both mean the same thing
- Gherkin cant share definitions across files. Test conditions like "poor connection" are defined in one `Rule` description and other files use them by name, so a harness has to dig that definition out of prose.
- Common Gherkin advice disagrees with ours in places. We use first person, "should", snake_case file names and performance thresholds in specs, [GHERKIN.md](research/GHERKIN.md) lists each difference and why.
- The skills only work inside this repo, because they read `research/` and `AGENTS.md` which dont get installed with them.
  - ✅ Decided: follow Spec Kit and BMad. The framework rules (not the rationale) ship once in one skill's `assets/` and get written into the user's project on first use, the skills read them from there and an update step shows the differences rather than overwriting. `research/` stays here for people only.
  - ... not built yet though.
- The framework's own goal has no measure. The front runner is the share of scenarios that pass on the first generation with no human fixes.

## Sources

- Gojko Adzic, _Impact Mapping_ (2012) and _Specification by Example_ (2011)
- Tom Gilb, _Competitive Engineering_ (2005), _Planguage_
- Eric Evans, _Domain-Driven Design_ (2003)
- [UbiLang: Ubiquitous Language specification](https://www.ubiquitouslanguage.org/)
- Matt Wynne and Aslak Hellesøy, _The Cucumber Book_
- Simon Brown, the _C4 model_
- _ISO/IEC 25010:2023_, product quality model
- [BDD knowledge base: Gherkin best practices](https://github.com/markddavidoff/bdd-knowledge-base/tree/main/docs/gherkin/best-practices)