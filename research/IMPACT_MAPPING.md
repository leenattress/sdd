# Impact mapping

A way to record why the system is being built, so that every feature traces back to a measurable business goal. It sits above the product file in the [spec hierarchy](SPEC_HIERARCHY.md).

## Why we use it

An AI fills every gap in a spec with a guess. The impact map gives it the intent to make those guesses well, and tells it what *not* to build.

- **Resolves ambiguity.** When the specs leave a choice open, pick the option that best serves an impact.
- **Prevents over-building.** A feature that serves no impact, or that is listed as a non-goal, is not built.
- **Keeps the specs honest.** A capability that no impact needs is a candidate for deletion.

## The four levels

| Level | Question | Holds | Example |
|---|---|---|---|
| **Goal** | Why? | One measurable business outcome | Users who switch from paper still use the app after 30 days |
| **Actors** | Who? | People whose behaviour must change for the goal to be met, or who could block it | Someone with an unreliable connection and an old computer |
| **Impacts** | How? | The change in an actor's behaviour that moves the goal | Keeps planning their day in the app when offline |
| **Deliverables** | What? | What we build to cause the impact. These map to capabilities | `offline` |

Read it left to right as a sentence: *"To reach **goal**, **actor** must **impact**, which we support by building **deliverable**."*

## Writing a good impact map

- **The goal is an outcome, not a feature.** "Users keep using it" is a goal. "Build a sync engine" is not.
- **The goal is measurable.** Give it a scale, a way to measure it, its current value and a target. If you can't measure it, it isn't a goal yet.
- **Have one goal at a time.** Several goals compete with each other, and the AI can't trade them off.
- **Actors are people, not systems.** Include actors who could block the goal (for example, an IT department that won't allow installs).
- **Impacts are behaviour changes, not features.** Write what the actor does differently ("plans their day in the app"), not what the app does ("has a planner").
- **Deliverables are options, not commitments.** An impact can have several possible deliverables. Build the smallest one that works first.
- **Impacts are assumptions.** Each one is a bet that the behaviour change moves the goal. Mark the ones you're unsure of.
- **List non-goals.** Things we have chosen not to build, even if they look useful.

## Where it lives

The impact map is part of the spec. It is stored as structured YAML, like `language.yml`, so people and AI read it the same way.

```
specs/
  impact_map.yml          # why: goal, actors, impacts, non-goals
  language.yml
  <product>.product.feature
  <capability>/
    ...
```

```yaml
goal:
  statement: Users who switch from paper still use the app after 30 days.
  scale: Percentage of new users still active 30 days after first use
  meter: Count of installs active on day 30 divided by installs on day 0
  current: unknown
  target: 60%

actors:
  - actor: someone with an unreliable connection and an old computer
    impacts:
      - impact: keeps planning their day in the app when offline
        deliverables: [offline]
        shown_by: My tasks are always available, whatever the network
      - impact: doesn't give up because the app is slow on their computer
        deliverables: [compatibility, simplicity]
        shown_by: The app works on the weakest computers I might own
        assumption: true      # not yet shown to move the goal

non_goals:
  - Sharing lists with other people
  - Reminders and notifications
  - A mobile app
```

- `deliverables` name capability folders under `specs/`. This is the link from *why* to *what*.
- `shown_by` is the name of the product `Rule` that shows the impact.
- `assumption: true` marks impacts we believe but haven't shown.
- The example uses the todo app, which exists to show the framework working. Its values are illustrative, not real targets.

## How it relates to the other levels

| Impact map | Spec level | Link |
|---|---|---|
| Goal | None | Measured after release. It is not an acceptance test. |
| Actor | Product file | The *As a* in the product story |
| Impact | Product file | Each impact is shown by a product `Rule` and its journey |
| Deliverable | Capability folder | One deliverable is one capability |
| Non-goal | All levels | No spec may describe it |

### Traceability rules

- Every capability is a deliverable of at least one impact.
- Every impact has at least one deliverable and a product `Rule` that shows it.
- No scenario describes a non-goal.
- Breaking any of these is a spec bug. Fix the map or the specs; don't let the code pick a side.

## Reading order

The impact map comes first:

1. Impact map
2. Language
3. Product file
4. Capability files
5. Behaviour files

## When to change it

| Situation | Action |
|---|---|
| Someone asks for a new feature | Find the impact it serves. If there isn't one, it doesn't get built, or the map needs a new impact first. |
| An impact is shown not to move the goal | Remove it, then remove any deliverables that only it needed |
| The goal is met | Set a new goal, and review which impacts still matter |
| We decide not to build something | Add it to `non_goals` |

## References

- *Impact Mapping*, Gojko Adzic (2012): <https://www.impactmapping.org/>
- *Competitive Engineering*, Tom Gilb (2005), for the scale, meter and target fields that make goals measurable (Planguage)
