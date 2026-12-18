---
name: design-ux
description: Writes specs/design.yml, the imperatives that shape how the app is presented - the look, each screen's layout and controls, and the step-by-step flow for every action. Derives them from the specs (what each actor comes to do, and how much of each thing there is), explores 2–3 genuinely different concepts with the user, walks every flow through the chosen one, and agrees each imperative one question at a time. Never adds behaviour. Use when asked to design, redesign, critique or fix the UX, layout, screens, controls, flows or navigation, when the user says the UI is confusing or a jumble, before align-app builds UI for the first time, or after spec changes add actions, domain things or screens.
---

# Design UX

Turn the specs into `specs/design.yml`: a set of imperatives that say how the app looks, what each screen holds and where, which controls it shows and when, and the exact steps for every action. `align-app` builds the UI from it, and every line can be checked against a screenshot.

An LLM left to itself draws the storage structure, puts every attribute everywhere and gives everything equal weight. So work out what matters first, try really different options, test them against the real actions, and only then write imperatives.

## Ground rules

- **Write only `specs/design.yml` and `specs/design/mockups/`.** Never edit feature files, `language.yml`, `impact_map.yml`, `research/`, `app/`, `tests/`, `specs/design/inspiration/` or `specs/design/approved/`. Mockups worth critiquing go in `specs/design/mockups/`; other working notes (jobs, volumes, rough wireframes) go in the session folder, never the repo.
- **Never add behaviour.** Design decides where things sit, what is prominent, grouped, ordered or hidden until needed, which control does what, and how it looks. It never decides what the app does. If a good design needs behaviour no scenario requires, such as undo, search, sorting, a confirmation or an extra message, it is a **spec gap**. Record it and design without it.
- **Specs win, and are never repeated.** The modern-look criteria, the interaction limit, window sizes and input methods are already `Rule`s. The design chooses within them; it doesn't restate them. Drop any imperative that breaks a scenario or an `@nfr` rule.
- **Use the domain language** for every word on screen, and never a word from an `avoid` list unless its reason allows it.
- **UI words are fine, technology is not.** "Field", "panel", "column", "on hover" and "Enter" are fine. Never name a framework, library, component kit or platform control.
- **The user decides.** Ask one question at a time. Anything the user hasn't explicitly agreed gets `status: proposed`.

## The file

```yaml
look:

  - id: colour
    name: Colour
    must:
      - The accent colour marks only focus, the selected list and the complete control of a completed task
    because: One accent colour is allowed, so it goes where the eye should land
    status: proposed

screens:

  - id: task-list
    name: My task list
    layout:
      - The add field sits at the top and has focus when the app opens
      - My lists sit in a narrow column on the left, the current one highlighted
      - The remaining count and the filters sit together below the tasks
    controls:
      - Each task shows a complete control on its left, then its title, and nothing else
      - Delete appears only while a task is hovered or focused
    because: Adding and completing happen many times a day; deleting is rare
    status: proposed

flows:

  - id: add-a-task
    name: Add a task
    feature: tasks/adding_tasks.feature
    screen: task-list
    steps:
      - Type the title in the add field
      - Press Enter; the task appears last and the field keeps focus
    status: proposed

rejected:

  - option: Lists as tabs across the top
    reason: Breaks down past about 7 lists, and there can be 20
```

- **look:** only what the specs leave open: where the accent goes, which 3 font sizes are used for what, density, icons or words. One entry per area.
- **screens:** one per screen or panel. `layout` says where things sit and in what order; `controls` says what each thing shows and when controls appear.
- **flows:** one per action the specs name, and at least every action in the interaction-limit `Rule`. `feature` is the path under `specs/`. Each step is one interaction as the specs define it (typing text is one), so the number of steps is the interaction count. End the last step with what I see afterwards. Add `keys:` when the keyboard route differs from `steps`, with the shortcut using the primary modifier key.
- **rejected:** the options considered and why they lost, so a later run doesn't try them again.

A good imperative says one thing, in the present tense, specific enough to fail a screenshot: "The add field sits at the top and has focus when the app opens", never "a clean layout". Each screen gives its reason from a job, a volume or a `Rule`, never "it looks modern". Keep to plain block YAML, one value per line, and quote any value that contains `: `, ` #` or starts with a symbol.

## Making it beautiful

Left to defaults, the look comes out as grey boxes, square controls, tight rows and loud accent fills. That is correct but ugly. A `look` is only done when it pins down all of these with exact values, so `align-app` has nothing left to default:

- **Tone layering, not lines.** Give 3 flat greys (base, panel, card) per appearance, plus hover and hairline. Separate areas by tone; use a 1-pixel hairline only on cards and fields.
- **Real colours, both appearances.** Give hex values for every tone, text, muted text and the accent, in light and dark. Check every text pair reaches the contrast the specs ask for.
- **Accent as a whisper.** Accent text, rings and small fills. Never a big block of accent. Selection looks the same everywhere: one "selected" treatment for lists, filters and switches.
- **Hierarchy by weight and tone.** With a limited number of sizes, spend one on a real heading, and get emphasis from bold weight and muted versus normal text.
- **Soft, consistent shape.** One corner radius for large surfaces and one for small controls. Round or circular complete controls. Rounded-stroke icons the colour of their text.
- **Generous, aligned space.** Give exact padding, gaps and row heights, and a maximum content width so wide windows don't stretch text. Line things up into columns: controls in one, titles in another.
- **Quiet until needed.** Controls not in use are muted with no fill, and gain a fill on hover or focus.
- **A reference beats adjectives.** Read every image in `specs/design/inspiration/` and every screenshot in `specs/design/approved/` first. Name the reference in `look` and copy its layout, tones, spacing and shape. Leave its features out unless the specs have them. Never contradict an approved screenshot without asking.
- **Show it before writing it.** Mock the chosen look as plain HTML in `specs/design/mockups/`, in both appearances, and screenshot it. If you are unsure, add a kitchen sink of labelled variants (accent, row style, controls, selection, corners) so the user can critique by letter.

## Modes

| Situation | Start at |
|---|---|
| `design.yml` is empty | Step 1 |
| The specs changed: new actions, terms or screens | Step 1 for what changed, then step 4 for the flows it touches |
| The app exists and the UX is wrong ("it's a jumble") | Step 4 on the running app, then steps 2 and 5 for whatever fails |

## Read first

1. `specs/impact_map.yml`: the actors and why they use the app
2. `specs/language.yml`: the domain things, how they relate, and their commands
3. the product file, every capability file, then every behaviour file. Note every `@nfr` rule on interactions, appearance, window sizes and input methods.
4. `specs/design.yml`: what is already agreed, and what was rejected. Never reopen a rejected option unless the specs changed the reason it lost.
5. If the app exists: `app/STACK.md`, for how to run it

## 1. Understand (notes only)

Write these to the session folder, not to `design.yml`. They are the reasoning, not the design.

- **Jobs:** what each actor comes to do, in their words ("get a task out of my head before I forget it"), from the impacts and the *I want* lines. Skip actors who never use the app. Rank by how often × how much it matters. Ask the user to confirm the ranking: it decides prominence.
- **Volumes:** how many lists, tasks, statuses and so on usually exist, and the most. The specs rarely say, so ask. Volume decides layout more than anything else.

| Shape | Suggests |
|---|---|
| One thing I work in most of the time | It gets the main area |
| A few peers (about 7 or fewer) I switch between | An always-visible switcher |
| Dozens or more items | A dense list, scan attributes lined up |
| Items moving through states | Grouped by state, or a board |
| Attributes needed only when acting on one | Shown on demand |
| Rare or destructive actions | Kept apart from frequent ones |

## 2. Explore

Sketch **2 or 3 concepts that are really different**, each built around a different top job or reading of the volumes. For each give an ASCII wireframe (or plain HTML in the session folder, screenshotted), the job it puts first and what it makes harder, and the step count for every action in the interaction-limit `Rule`. Drop any concept that breaks a `Rule` before showing it. Ask the user to choose: the concepts (recommended first), "mix them", or "none, try again".

## 3. Draft

Write the chosen concept to `design.yml` as `status: proposed`: the look, every screen, and a flow for every action. Put the losing concepts in `rejected`.

## 4. Walk through

Walk every flow, in job rank order, against the draft (or screenshots of the running app at the window sizes and appearances the specs name):

1. **Eye:** does it land on the top job's thing and action first? What competes?
2. **Steps:** within the limit? Any dead ends, back-tracking, or something to remember from another screen?
3. **States:** empty, one, typical, the most, a 200-character title, first use, the smallest window, and every condition the specs name.
4. **Consistency:** the same thing looks and behaves the same everywhere, with one way to reach it.
5. **Language and access:** domain words only; keyboard order follows the job rank; focus always visible.

Common causes of a jumble: the storage structure shown instead of the jobs, every attribute everywhere, equal weight on everything, one thing in two places, chrome no job needs. Record each problem with the flow it hurts and its evidence.

## 5. Decide, one question at a time

Worst problem first. Show the evidence in two or three lines, then ask a multiple-choice question with the harness's question tool (search for one if none is listed; fall back to a numbered list in chat): 2 to 4 concrete options, recommendation first, and always **"Leave it alone"**. Rewrite the imperatives to match the answer, add the losers to `rejected`, and re-check the other problems. Never batch questions. If the user stops, leave the rest `proposed`.

Repeat steps 4 and 5 until a walk through every flow finds nothing new.

## Spec gaps

When the design needs behaviour, a state or a word the specs don't have, don't invent it. Record the flow it serves, what is missing and a proposed spec wording, for `add-feature` or `review-specs`.

## Report

- the jobs and volumes it was built on (from the notes)
- screens and flows added, changed or deleted, and which are still `proposed`
- open problems the user left, and spec gaps with proposed wording
- next: agree the proposed items in the editor's Design page, then run `align-app`

## Done means

- Every action the specs name has a flow, within the interaction limit, on a screen that exists.
- Every imperative is checkable against a screenshot and adds no behaviour.
- A walk through every flow finds no problem the user hasn't decided on.
