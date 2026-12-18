# Spec editor

Browse the specs as one tree, from the goal down to the scenarios. Everything is view only except the Design page, which edits `specs/design.yml`.

```
npm install
npm run dev      # then open the URL it prints and pick the repo or specs folder
npm run build    # type-checks and builds to dist/
npm run lint
```

Files are read and written in the browser and nothing is sent anywhere. In Edge and Chrome, saving writes `specs/design.yml` in place. Other browsers can only read the folder, so saving downloads the file instead.

- `src/lib/`: the YAML and Gherkin parsers, the model that builds the tree and language from them, and `design.ts`, which reads, checks and writes `design.yml`
- `src/components/`: the tree, breadcrumbs, pages, language panel, glossary and design page
