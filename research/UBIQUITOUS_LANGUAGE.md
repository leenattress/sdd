# Ubiquitous language

How to find, define and use the words the specs are written in.

## What it is

Eric Evans named the practice in *Domain-Driven Design* (2003). Martin Fowler sums it up as "the practice of building up a common, rigorous language between developers and users". The same words are used in conversation, in the specs and in the code. Fowler and Evans stress that the language must be rigorous, "since software doesn't cope well with ambiguity", and that it changes as understanding grows.

Evans gives the two duties of the practice in one sentence:

> Domain experts should object to terms or structures that are awkward or inadequate to convey domain understanding; developers should watch for ambiguity or inconsistency that will trip up design.

It is **not**:
- a data dictionary, which describes storage;
- a translation table from business words to IT words;
- jargon, which grows without anyone agreeing it;
- one vocabulary for a whole organisation;
- a replacement for talking to the people who know the domain.

The language is the agreement. `language.yml` is only the record of it.

## Why it matters more with AI

An AI coins words as it goes, then reuses them in every later session. After a few weeks, one concept can carry four names ("order", "purchase", "checkout", "transaction"), spread through specs, code and docs. UbiLang calls this **semantic debt**. It is cheapest to fix while it is still in the specs, before code is built on it.

This framework makes three rules from that:

1. **The AI may propose a word, but only a person can confirm it.** Terms the AI coins are marked `status: proposed` until someone decides.
2. **Rejected words stay on record, with a reason.** This stops the AI, or a person, bringing them back.
3. **Domain words in the specs come from the language.** A domain noun, state or verb in a step that isn't in the language is a spec bug. Everyday English is not.

## How to find it

Collect the words before writing scenarios. The words come from the people who know the domain, not from the UI or the code.

| Technique | Use when | What it gives |
|---|---|---|
| **Listen** | Always | The nouns and verbs domain experts actually say. Write them down word for word. |
| **Event Storming** (Alberto Brandolini) | New product or large area, 2–4 hours | Things that happen in the domain, the actions that cause them, the people involved, and where one capability's language ends and another's begins |
| **Example Mapping** (Matt Wynne) | One feature at a time, 15–25 minutes | Rules and examples in the experts' words, plus the questions nobody can answer yet |
| **The `add-feature` interview** | Every spec change | Its "Language" question checks each new word against `language.yml` before any scenario is written |

The usual order is:
1. Event Storming, which gives the language and the capabilities.
2. Example Mapping, which gives the rules and examples.
3. Gherkin, which writes them down as specs.

### Signs of a problem

- **Two words for one thing.** "Task" and "todo" are an example. Pick one.
- **One word meaning two things.** Fowler's example is an electricity company's "meter", which meant the grid connection, the customer's supply or the physical device. Split the word, or give each meaning its own context.
- **Experts argue about a definition.** This often means there is a hidden boundary between two contexts. Split the term into one per context; don't average the meanings.
- **A UI or storage word turns up in a definition.** Words like click, field, row or record mean the definition describes how the system is built, not the domain.
- **Abbreviations.** Spell the word out unless everyone already uses the abbreviation, such as ISBN.

## What goes in, and what doesn't

The language is **domain language, not test language.** It teaches people and the AI the business domain the app serves: the things in it, how they relate, the conditions they can be in, and what can be done to them. It is a DDD domain model, not a phrasebook and not a test glossary.

| Goes in | Stays out |
|---|---|
| Domain things: aggregates, entities and value objects (list, todo, status) | **Test and environment language:** devices, hardware profiles, network conditions, platforms, input methods, interaction counts, display settings, timings and size budgets. Define these in the description of the `Rule` that uses them. |
| How those things relate (a todo belongs to exactly one list) | Everyday phrases an LLM already understands ("restart the app", "organise my tasks for the day") |
| Specifications: conditions a thing can satisfy (active, completed) | Rules and behaviour ("new todos start in Inbox"). These are scenarios. |
| Commands, domain events and domain services (complete, reopen, sync) | Quality criteria ("modern look" checklists). These go in the description of the `Rule` they belong to. |
| Named instances that are part of the domain (Inbox, In progress, Done) | UI and technology words (button, click, row, endpoint) |
| Rejected synonyms, with the reason | One-off words used in a single scenario |

**The test for a term:**
1. Is it a concept of the business domain, something a domain expert would recognise as *their* word? If it describes how the app is tested, run or measured, leave it out.
2. Would different authors, or the AI in different sessions, name it differently or give it different meanings? If any reader would understand it the same way anyway, leave it out.

## How to define it

All terms live in one flat list in [`specs/language.yml`](../specs/language.yml). Each entry starts with `term:`, which holds the exact spelling used in the specs. Spaces and capitals are kept as written, for example `term: 'To Do'`. Each term belongs to one **context**, and each context matches one capability folder. This follows DDD's bounded contexts: within a context, every word has exactly one meaning.

```yaml
terms:
  - term: todo                      # exact spelling used in the specs
    context: tasks                  # the capability folder that owns it
    kind: entity                    # a DDD building block; see Kinds
    definition: One thing I need to do.
    belongs_to: exactly one list    # relationships
    has: [title, status]
    avoid:                          # rejected words, with the reason
      - { word: task, reason: Synonym of todo. }
      - { word: 'To Do', reason: Spelling variant of todo. }

  - term: status
    context: tasks
    kind: entity
    definition: A stage of my workflow.
    instances: [Inbox, In progress, Done]   # named instances in the domain

  - term: device
    context: offline
    kind: entity
    definition: One of my computers with the app installed, holding its own copy of my todos.
    status: proposed                # coined by the AI, not yet confirmed
```

### Fields

| Field | Required | Meaning |
|---|---|---|
| `term` | Yes | The exact spelling used in the specs, including spaces and case. Quote it if it contains `:` or `#`, or is a YAML word such as `yes`, `no`, `on`, `off` or `null` |
| `context` | Yes | The capability folder that owns the term |
| `kind` | Yes | The DDD building block; see below |
| `definition` | Yes | What it means, in one sentence a domain expert would sign off |
| `has` | No | The terms it contains |
| `belongs_to` | No | What it is part of, with the multiplicity |
| `instances` | No | The named instances the domain itself has |
| `avoid` | No | Rejected words, each with a `word` and a `reason` |
| `status` | No | Leave it out when confirmed. `proposed` means the AI coined it and a person hasn't confirmed it. `deprecated` means it is replaced, and `replaced_by` names the replacement |

### Kinds

Kinds are DDD building blocks (Evans), plus the Event Storming and CQRS terms that DDD practice uses.

| Kind | Meaning | Example |
|---|---|---|
| `aggregate` | A cluster of things that change together, with one root | list |
| `entity` | A thing with its own identity that changes over time | todo, status, device |
| `value object` | A thing defined only by its values, with no identity of its own | title, filter |
| `specification` | A condition a thing does or doesn't satisfy | active, completed, synced |
| `command` | Something I ask the domain to do. Usually the `When` | add, complete, reopen |
| `domain event` | Something that happened in the domain | *(none yet)* |
| `domain service` | Domain behaviour that belongs to no single thing | sync |
| `read model` | A way of looking at the domain that holds no data of its own | board |

### Writing a good definition

- **Say what it is in the domain, not how it is stored or tested.** "A todo in Done", not "a row with done = 1".
- **Say what it isn't.** Words that are easy to confuse go in `avoid`, with the reason.
- **Keep rules out.** A definition says what a word means. A rule says what happens. "Reopen: make a completed todo active again" is a definition. "Reopening returns a todo to Inbox" is a rule, so it belongs in a scenario.
- **One entry per spelling.** The same `term` appears once in the whole file, even across contexts, because the feature files share one set of steps. If two contexts need the word with different meanings, pick a different word for one of them.
## How to use it

- **In specs.** Domain nouns, states and verbs in steps use the language's words exactly, never a word from an `avoid` list. Everyday English needs no entry.
- **In code.** `align-app` names the code's domain model after the terms and their kinds, and respects their relationships.
- **When adding a term.** Apply the test above first. If it passes, add the term to `language.yml`, then use it in the specs. If the AI coins it, mark it `status: proposed`. Before removing that status, write down who confirmed it, and when.
- **When renaming a term.** Rename it everywhere in one change: `language.yml`, every feature file, and the code. Move the old word to `avoid`, with the reason.
- **When retiring a term.** Set `status: deprecated` and `replaced_by`. Don't delete it silently; readers will still meet the old word.
- **When reviewing.** `review-specs` checks the language in both directions:
  - **Specs against the language:** domain words in steps that aren't in the language, and words from `avoid` lists.
  - **The language itself:** entries that fail the test above (test or environment language, everyday phrases, rules, criteria, UI words), and terms no spec uses.
## Sources

- Eric Evans, *Domain-Driven Design* (2003)
- Martin Fowler, [UbiquitousLanguage](https://martinfowler.com/bliki/UbiquitousLanguage.html) (2006) and [BoundedContext](https://martinfowler.com/bliki/BoundedContext.html) (2014)
- Mathias Verraes, [Ubiquitous Language](https://verraes.net/2011/05/ubiquitous-language/) (2011): one term per concept, strict spelling, no abbreviations
- [UbiLang specification](https://www.ubiquitouslanguage.org/): a YAML glossary per bounded context, built for AI agents. Each term records its origin and status, plus rejected words with a reason and date. This is the source of the `status` and `avoid` fields.
- [Ubiquitous Language Glossary Template](https://markdowneditor.cc/en/templates/architecture/ubiquitous-language): synonyms to avoid, examples, the same word in other contexts, and rules for changing the language
- Microsoft, [Using domain analysis to model microservices](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis)
- DDD Crew, [Bounded Context Canvas](https://github.com/ddd-crew/bounded-context-canvas) and [DDD Starter Modelling Process](https://github.com/ddd-crew/ddd-starter-modelling-process)
- [DDD Sample Application](https://dddsample.sourceforge.net/characterization.html), the cargo-shipping example from Evans's book (Cargo, Voyage, Leg, Itinerary, Handling Event)
- EAC, [Discovery techniques](https://ready-to-release.github.io/eac/explanation/specifications/discovery/): Event Storming → Example Mapping → Gherkin
