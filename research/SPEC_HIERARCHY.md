# Feature file hierarchy

A way to organise Gherkin specs in levels, from product goals down to detailed behaviour, so that every level can still run as an acceptance test.

## The three levels

| Level | File name | How many | Holds | Steps are |
|---|---|---|---|---|
| Product | `<product>.product.feature` | One | Who the product is for, its goals, and journeys that cross capabilities | Coarse |
| Capability | `<capability>.capability.feature` | One per capability | The boundaries of one area, rules that span its features, and how it interacts with other areas | Medium |
| Behaviour | `<behaviour>.feature` | Many per capability | Detailed rules, boundaries and edge cases | Detailed |

Every file is a normal `.feature` file. The level appears only in the name (a double extension) and a tag, so test runners, editors and parsers handle every file the same way.

## Layout

```
specs/
  language.yml
  design.yml
  <product>.product.feature
  <capability>/
    <capability>.capability.feature
    <behaviour>.feature
    <behaviour>.feature
```

- One folder per capability, containing its capability file and its behaviour files.
- The product file and the language sit at the root of `specs/`.
- Notes and other material that isn't part of the spec go outside `specs/`.

## Tags

| Tag | Where | Meaning |
|---|---|---|
| `@product` | Top of the product file | Product level |
| `@capability` | Top of each capability file | Capability level |
| `@nfr` | Feature or `Rule` | Non-functional requirement, such as performance, size, compatibility, or look and feel |

Tags let a test run select one level, or only the non-functional requirements.

## How levels relate

- **Steps get coarser going up.** A high-level step is made up of lower-level steps. For example, *"I organise my tasks for the day"* at the product level is made up of *add*, *complete*, *reorder* and so on lower down. Every level is still executable; higher levels are run as end-to-end journeys or smoke tests.
- **Say each rule at one level only.** Higher levels hold only what lower levels can't say: cross-area journeys, rules that apply everywhere, and quality targets. Repeating a rule at two levels means the two copies will eventually contradict each other.
- **Precedence:**
  - For exact behaviour, the more detailed level wins.
  - For intent, and anything the detail leaves open, the higher level wins.
  - Two files at the same level disagreeing is a spec bug. Fix the spec; don't let the code pick a side.
- **Traceability:** every behaviour file belongs to a capability folder, and every capability is served by the product goals.

## Ubiquitous language

The domain's shared words are the project's ubiquitous language (from Domain-Driven Design). It is **domain language, not test language**: a DDD domain model that teaches people and the AI the business domain. It holds the domain's things, how they relate, the conditions they can satisfy, the commands, and the rejected synonyms, all in one file, `specs/language.yml`. It is a flat list of `terms`, each with the exact spelling used in the specs, the bounded context (capability folder) that owns it, and a DDD kind. [UBIQUITOUS_LANGUAGE.md](UBIQUITOUS_LANGUAGE.md) covers what belongs in it, how to find and define the terms, and the full format.

```yaml
terms:
  - term: todo
    context: tasks
    kind: entity
    definition: One thing I need to do.
    belongs_to: exactly one list
    avoid:
      - { word: task, reason: Synonym of todo. }
```

- The language is part of the spec. Domain words in steps use it exactly, and feature files never redefine them.
- Each word is defined once, in the context that owns it, and can be used by any feature file.
- Test and environment conditions are not domain language, so they never go in the language. Examples are "poor connection", "minimum supported device" and the supported platforms. Define each one once, in the description of the `Rule` that owns it. Other files then use the name, such as *"Given I have a poor network connection"*.
- The language holds no rules, quality criteria or everyday phrases. Rules are scenarios. Quality criteria go in the description of the `Rule` they belong to.
- Add a new term to the language first, then use it in features.

## Design

Feature files never mention the UI, so they leave open how the app is presented. `specs/design.yml` holds those choices as imperatives: the look the look rules leave open, what each screen holds and where, which controls show when, and the step-by-step flow for every action, each traced to its feature, plus the options rejected along the way. The `design-ux` skill writes it with the user, and the editor can edit it.

- It never adds behaviour. If a design needs behaviour, the behaviour goes into a feature first.
- Every level of the feature files wins over it. It wins only over the generator's own taste.
- It is read last, after the behaviour files.

## Reading order

Specs are read top-down, both by people and when generating code:

1. Language
2. Product file
3. Capability files
4. Behaviour files
5. Design

Build work goes the other way: behaviour scenarios pass first, then capability rules, then product journeys, because each level is made of the one below.

## When to add a file

| Situation | Action |
|---|---|
| New product goal | Add a rule and journey to the product file; check it is served by an existing or new capability |
| New area of the product | New capability folder and capability file |
| New detailed rule within an area | Add to an existing behaviour file, or start a new one if it is a distinct behaviour |
| New shared term or measurable condition | Add to `language.yml`, under the context of the capability that owns it |
| Capability file gaining detailed edge cases | Move the detail down into a behaviour file |
