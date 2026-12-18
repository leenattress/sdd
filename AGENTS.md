# Agent instructions

## How this repository works

This is a spec-driven system. The Gherkin feature files in `specs/` are the single source of truth for the application's behaviour and design.

- **Specs → code:** The application is regenerated from the specs using LLM skills. Never hand-edit generated source code. To change behaviour or presentation, change the feature files or `specs/design.yml`, then regenerate.
- **Only `align-app` writes app code:** Code under `app/` and `tests/` is generated ONLY by the `align-app` skill, run against the specs. No other skill, request or quick fix may edit it directly, not even a one-line tweak. If the app needs to change, change the specs first, then run `align-app`.
- **Specs → tests:** The same feature files are executed as the acceptance tests for the generated application. A behaviour without a scenario is untested and must not be relied on.
- **Tech-agnostic:** Specs never name a language, framework, storage mechanism, UI control or API. Technology choices belong to the generation step, not the spec.

Add or change a feature in the specs with the `add-feature` skill (`.agents/skills/add-feature/SKILL.md`). Check the specs for misalignments with the `review-specs` skill (`.agents/skills/review-specs/SKILL.md`). Decide how the app is presented with the `design-ux` skill (`.agents/skills/design-ux/SKILL.md`). Generate or update the app with the `align-app` skill (`.agents/skills/align-app/SKILL.md`). Build, run and test commands live in `app/STACK.md` once it exists.

## Layout

- `specs/`: the executable specs, in three levels. See `research/SPEC_HIERARCHY.md` for what each level holds and which level wins when two disagree.
  - `todo_app.product.feature`: the product goals, written as coarse journeys.
  - `<capability>/<capability>.capability.feature`: one per capability (offline, compatibility, simplicity, ux, tasks).
  - `<capability>/*.feature`: detailed behaviour within that capability.
- `specs/language.yml`: the domain's ubiquitous language, in the Domain-Driven Design (DDD) sense. See *The domain language* below.
- `specs/design.yml`: how the app is presented, as imperatives the feature files leave open. It holds the look the look rules leave open, each screen's layout and controls, and the step-by-step flow for every action (one step per interaction, traced to its feature), plus the options rejected. It may use UI words but never names a technology, never adds behaviour, and loses to any scenario it disagrees with. Only `design-ux` and the editor write it.
- `specs/design/`: the pictures behind `design.yml`, in three folders that carry different weight:
  - `inspiration/`: reference images I like. They guide the look only; their features are never built unless a scenario asks for them.
  - `mockups/`: proposals from `design-ux` (HTML or images) for me to critique. Not binding.
  - `approved/`: screenshots of the real app that I have approved, named `<screen>-<appearance>-<width>x<height>.png`. They pin the look: `align-app` must match them, and a visible difference is a failure unless I approve the new screenshot. Only I approve, by asking for a screenshot to be moved here.
  - When they disagree: feature files win, then `design.yml`, then `approved/`, then `mockups/` and `inspiration/`.
- `research/`: reference material. Follow `research/GHERKIN.md` when writing or reviewing specs, and `research/SPEC_HIERARCHY.md` for how the levels fit together.
- `editor/`: a hand-built browser editor (React, Vite and TypeScript). It shows the specs as one tree (goal > actor > impact > product rule and capabilities > behaviours), with a breadcrumb back to the goal on every page and the language terms used on that page. Everything is read-only except its Design page, which edits and saves `specs/design.yml`. It is framework tooling, not generated from the specs, so it may be edited by hand. Run it with `npm install` then `npm run dev` in `editor/`. It reads the YAML and Gherkin itself (`editor/src/lib/`), so keep `specs/*.yml` to plain YAML (block maps and lists, flow `[...]` and `{...}`, quoted strings) and quote any flow value that contains a comma.

When generating code, read the specs top-down: the impact map, the language, the product file, then the capability files, then the behaviour files, then the design.

## The domain language

`specs/language.yml` is **domain language, not test language.** It teaches an LLM the business domain the app serves: what the things in it are, how they relate, the conditions they can be in, and what can be done to them. Read it to understand the domain before reading or writing any spec or code.

- **It holds DDD building blocks only.** One flat list of `terms`. Each term has:
  - the exact spelling used in the specs;
  - the bounded context (capability) that owns it;
  - a DDD `kind`: aggregate, entity, value object, specification, command, domain event, domain service or read model;
  - a definition;
  - its relationships (`has`, `belongs_to`);
  - its named instances;
  - any rejected synonyms (`avoid`), each with a reason.
- **It does not hold test or environment language.** Devices and hardware profiles, network conditions, platforms, operating-system versions, input methods, interaction counts, display settings, timings and size budgets describe how the app is tested or must perform. They are not the domain. They are defined in the description of the `Rule` that uses them, in the feature file that owns them.
- **It does not hold everyday phrases.** "Restart the app" and "organise my tasks for the day" need no definition, because any reader understands them.
- **It does not hold rules or quality criteria.** "New todos start in Inbox" is a scenario. "Modern look" criteria belong in a `Rule` description.
- **The test for a new term:** is it a concept of the business domain? Would different authors, or the AI in different sessions, name it differently or give it different meanings? Add the term only if the answer to both is yes.
- Follow `research/UBIQUITOUS_LANGUAGE.md` when adding or changing terms. Mark terms the AI coins as `status: proposed` until a person confirms them.

## Spec conventions

- Group scenarios under `Rule:` blocks stated as true business rules; each feature opens with an *As a / I want / So that* story.
- Write declarative, first-person steps with one `When` per scenario. Use no UI wording ("click", "button", "checkbox"). Presentation belongs in `specs/design.yml`, not in feature files.
- Use the domain words from `specs/language.yml` exactly, and never a word from an `avoid` list. Add new domain words there before using them. Test and environment conditions are defined in the `Rule` that uses them, not in the language.
- Higher-level steps are coarse and made up of the detailed steps below them. Say each rule at one level only.
- Product and capability files carry an `@product` or `@capability` tag at the top.
- Typical phrasings:
  - *todo*, *my todo list*
  - statuses *Inbox* / *In progress* / *Done* (plus any I add); *active* / *completed* derive from Done
  - actions *add*, *complete*, *reopen*, *change "X" to "Y"*, *change the status of "X" to "Y"*, *change the name of my "X" list to "Y"*, *add a status*, *move the status "X" before "Y"*, *delete*, *clear completed*, *filter by "All|Active|Completed"*, *restart the app*
  - remaining count *"N item(s) left"*
- Prefer the existing step phrasings (e.g. `Given my todo list contains:` with a `title | status` table) before inventing new ones.
- Table cells are trimmed, so blank or whitespace values are written quoted (`""`, `"   "`) with an unquoted placeholder in the step.
- Non-functional requirements are tagged `@nfr` at feature or rule level.
- Business rules defined across files must stay consistent. For example, title validation (trimmed, non-blank, max 200 characters) applies to both adding and editing.
