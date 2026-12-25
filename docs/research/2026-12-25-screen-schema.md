# DemoTime screen file schema: proposal

Date: 2026-12-25. Status: proposal. No project file was changed.

## 0. Result

- The schema is in `/tmp/demotime-screen.schema.json` (JSON Schema draft 2020-12, 18 kB).
- One key is required at the top level: `match`.
- All objects are closed. Each object level has one free-form key: `meta`.
- The 4 sandbox specs are valid with 0 changes.
- One test fixture needs a 1-line change (section 4).
- The schema is not the source of truth. The hand-written rules in the code are the source. A parity test proves that the schema agrees.

Source reports of the 3 workers:

| Report | Subject |
|---|---|
| `/tmp/sc-schema-brainstorm-adopter.md` | View of the adopting project, field classification, extension policy |
| `/tmp/sc-schema-brainstorm-engine.md` | What the bar and the validators accept today, source of truth |
| `/tmp/sc-schema-brainstorm-tooling.md` | Editors, validators, line numbers, agents |

## 1. Field classification

Classes:

- **Required**: a file without this key is not valid.
- **Optional**: the key has a defined default.
- **Free-form**: the project owns the content. DemoTime does not read it.
- **Not in file**: the schema rejects the key.

### 1.1 Top level

| Key | Class | Default | Constraint | Reason |
|---|---|---|---|---|
| `match` | Required | none | Path pattern, see 2.3 | The bar cannot find the screen without it. No other key can replace it. |
| `screen` | Optional | File name without `.json` | Name: `A-Z a-z 0-9 _ -`, maximum 64 | The bar already sets this default (`src/bar.js:454`). The `check` rule `file/name` makes sure that it agrees with the file name. |
| `title` | Optional | Value of `screen` | Text, not empty | Display text only. |
| `description` | Optional | none | Text, not empty | One sentence for people and agents. |
| `example` | Optional | none | Path that starts with `/`, no hash | A real URL for a `match` that has `:name` or `/*`. `demotime test` opens it. |
| `skip` | Optional | none | Text, not empty: the reason | `demotime test` does not open the screen. The reason is mandatory, thus the type is text and not boolean. |
| `revision` | Optional | none | Text without spaces | The commit at which the spec was checked. Not a hash pattern: `jj` change IDs and tags are also permitted. |
| `roles` | Optional | Keys of all `permission.roles` | List of non-empty text, no duplicates | Sets the order of the role menu. The bar already calculates the default (`src/bar.js:755`). |
| `annotations` | Optional | `{}` | Object: name → annotation | A file with only tours or only states is valid. |
| `tours` | Optional | `[]` | List of tours | Onboarding mode. |
| `states` | Optional | `[]` | List of states. Marked Experimental | States mode. |
| `$schema` | Optional | none | Text | Editors use it to find the schema. The bar ignores it. |
| `meta` | Free-form | none | Object, any content | Owned by the project. See 2.2. |
| `version` | Not in file | — | — | `"version": 1` is in `config.json` (CLI design 1.4). One version for all files. |
| `notes` | Not in file | — | — | Use `description` for text, `meta` for data. |
| `checked`, `checkedStates` | Not in file | — | — | The bar writes these names into the object in memory (`src/bar.js:470`). A file must not contain them. |

### 1.2 Annotation (`annotations.<name>`)

The name uses the characters `A-Z a-z 0-9 _ -`, maximum 64. Tour steps and state changes refer to this name.

| Key | Class | Default | Constraint | Reason |
|---|---|---|---|---|
| `selector` | Required | none | CSS selector, or `role=<role>[name="<text>"]` | An annotation without an element has no function. |
| `does` | Required | none | Text, not empty | This is the content that the user reads. CLI rule `annotation/shape` already requires it. |
| `opens` | Optional | none | Text, not empty | Where the element goes. |
| `permission` | Optional | none | See 1.3 | Many elements have no rule. |
| `evidence` | Optional | `[]` | List of `path:line` or `path:line-line` | The schema checks the form only. `check` reads the file and the lines. |
| `status` | Optional | `needs-confirmation` | `verified` or `needs-confirmation` | The safe default: a claim is not verified until an agent says so. |
| `skip` | Optional | none | Text, not empty: the reason | `demotime test` does not check this selector. |
| `meta` | Free-form | none | Object | Owned by the project. |
| `example` | Not in file | — | — | `example` is a property of the screen, not of the element. Open decision D11. |

### 1.3 Permission (`annotations.<name>.permission`)

| Key | Class | Default | Constraint | Reason |
|---|---|---|---|---|
| `rule` | Required, or `roles` | none | Text, not empty | A permission object without a rule and without roles says nothing. |
| `roles` | Required, or `rule` | none | Object: role → `allowed` or `denied`, minimum 1 key | Drives the role menu. |
| `evidence` | Optional | `[]` | Same as 1.2 | Proof of the rule. |
| `status` | Optional | `needs-confirmation` | Same as 1.2 | |

### 1.4 Tour (`tours[]`) and step (`tours[].steps[]`)

| Key | Class | Default | Constraint | Reason |
|---|---|---|---|---|
| tour `id` | Required | none | `A-Z a-z 0-9 -`, maximum 64 | Used in the URL and in storage keys. Same charset as `checkTours`. |
| tour `title` | Required | none | 1 to 40 characters | Limit of the bar layout. |
| tour `steps` | Required | none | List, minimum 1 step | |
| tour `status` | Optional | `needs-confirmation` | Same as 1.2 | |
| tour `meta` | Free-form | none | Object | |
| step `key` | Required | none | Annotation name | The element of the step. `check` makes sure that the annotation is there. |
| step `short` | Required | none | 1 to 12 characters | Label in the step row. Open decision D12. |
| step `title` | Required | none | 1 to 60 characters | |
| step `text` | Optional | none | Text, not empty | |
| step `screen` | Optional | Screen of the file | Name | A step on a different screen. |
| step `press` | Optional | `false` | Boolean | The user must press the element. The engine reads only `true`. |
| step `go` | Optional | none | `link` or `send` | How the tour goes to the next screen. Not permitted together with `press: true`. |

### 1.5 State (`states[]`) and change (`states[].changes[]`)

| Key | Class | Default | Constraint | Reason |
|---|---|---|---|---|
| state `id` | Required | none | `A-Z a-z 0-9 -`, maximum 64 | |
| state `group` | Required | none | `errors`, `empty`, `loading`, `notices`, `dialogs` | The States menu has these 5 groups. |
| state `title` | Required | none | 1 to 40 characters | |
| state `when` | Required | none | 1 to 80 characters | The condition in the real product. Without it, the state is an invention. |
| state `changes` | Required | none | List, minimum 1 change | |
| state `evidence` | Optional | `[]` | List only | `checkStates` accepts only a list (`src/states.js:85`). |
| state `status` | Optional | `needs-confirmation` | Same as 1.2 | |
| state `meta` | Free-form | none | Object | |
| change `key` | Required, but not for a `dialog` change | none | Annotation name | A dialog has no element. |
| change kind | Required: minimum 1 | none | `invalid`, `show`, `hide`, `disabled`, `loading`, `empty`: only `true`. `message`, `text`: text. `banner`: `{tone: danger or info, text}`. `dialog`: `{title, text}` | The 10 kinds of `checkStates`. A flag with the value `false` has no effect, thus it is rejected. |

## 2. Design of the schema

### 2.1 Keyword subset

The schema uses only keywords that 3 versions of `vscode-json-languageservice` (5.3.11, 5.7.2, 6.0.0-next.3) and Ajv 2020 handle in the same way:

`$defs`, `$ref`, `type`, `properties`, `required`, `additionalProperties`, `propertyNames`, `enum`, `const`, `pattern`, `minLength`, `maxLength`, `minItems`, `minProperties`, `maxProperties`, `uniqueItems`, `anyOf`, `not`, `if`/`then`.

Editor keywords: `description`, `default`, `examples`, `patternErrorMessage`.

Not used, because one or more editors give wrong results: `unevaluatedProperties`, `$dynamicRef`, `$anchor`, `format`, `dependentRequired`, `dependentSchemas`, `prefixItems`, `contains`.

The schema has no `$id`. Add it when a public URL is available.

### 2.2 Extension policy: closed objects and `meta`

- `additionalProperties: false` at each level. A typing error such as `selctor` is an error with a clear message.
- One `meta` key at 4 levels: screen, annotation, tour, state. Its content is free.
- DemoTime will never read `meta`. A future DemoTime key cannot collide with a project key.

This is how "documented but flexible" is expressed: the documented keys are strict, and `meta` is the one open door.

Alternatives that were rejected:

| Option | Why not |
|---|---|
| `additionalProperties: true` | Typing errors are silent. This is the largest risk for specs that agents write. |
| `patternProperties: ^x-` (OpenAPI style) | Works, but project keys are mixed with DemoTime keys at each level. Left as open decision D14. |
| Free keys at the top level only | Projects want data on annotations most (owner, ticket, test ID). |

Growth rule: start strict. To relax a rule later breaks no file. To make a rule stricter later breaks files.

### 2.3 `match`

Pattern: `^/$|^/\*$|^(/([^/?#*:\s]+|:[A-Za-z_][A-Za-z0-9_]*))+(/\*|/)?$`

| Value | Result |
|---|---|
| `/`, `/items`, `/items/new` | Valid |
| `/items/:id`, `/orgs/:org/items/:id` | Valid |
| `/admin/*`, `/*` | Valid |
| `items`, `/items?tab=1`, `/items#x`, `/a/*/b` | Not valid |

**Caution:** the bar compares `match` with `===` today (`src/bar.js:504,522,537`, `src/onboarding.js:407`). The bar must get a `matchesPath` function before the schema ships. Plan task 4 covers `:name`. It does not cover `/*`. See open decision D15.

### 2.4 What the schema does not check

These rules stay in code (`demotime check`), because a schema cannot express them or because the level is configurable:

| Rule | Why not in the schema |
|---|---|
| `status: verified` needs evidence | The CLI design makes the level configurable (`error*`). Open decision D2. |
| Step `key` and change `key` are annotation names | Reference between 2 parts of the file. |
| Step `screen` has a file. `screen` agrees with the file name | Needs the file system. |
| Unique tour IDs and state IDs. No duplicate `match` or `screen` | `uniqueItems` compares full objects. Across files: not possible. |
| Evidence file is there, lines are in range | Needs the file system. |
| Permission role is in `roles` | Reference. |
| Maximum 1 `press` step in a row, `go` order | Needs `contains`, which is out of the safe subset. |
| CSS selector syntax, exactly 1 element | Needs a browser (`demotime test`). |
| Length limits after `trim` | The schema counts all characters. The difference is only spaces at the ends. |

### 2.5 Source of truth

Recommendation: **the code is the source. The schema is a checked copy.**

1. Shape rules move to one module, `src/spec/rules.js`. The CLI and the bar both use it. Each problem has `rule`, `path`, `message`.
2. `schema/screen.schema.json` is written by hand. It serves editors and agents.
3. A parity test (`test/schema.test.js`) runs a corpus of good and bad files through the rules and through the schema. It fails when the 2 results are different.
4. The validator for the parity test is a devDependency. Runtime dependencies stay at 0.

Effort: 5 to 7 hours.

Rejected: schema as the source with Ajv at runtime (4 packages, 2.3 MB, breaks the rule "no runtime dependencies"). Ajv standalone output is 70852 bytes and still needs `ajv/dist/runtime/ucs2length`. Generated schema from the rules: more code than the 2 files it replaces.

devDependency choice:

| Package | Dependencies | Size | Note |
|---|---|---|---|
| `ajv` 8.20.0 | 4 | 2.3 MB | Standard. Strict mode needs `addVocabulary(['patternErrorMessage'])` and `strictRequired: false`. |
| `@exodus/schemasafe` 1.3.0 | 0 | 164 kB | Same results on the corpus of 41 cases. |

The 2 packages agree. The decision is D16.

### 2.6 Editors

- JSON has no modeline. A JSON file cannot contain a comment.
- `demotime init` copies the schema to `.demotime/screen.schema.json`.
- Each spec gets `"$schema": "../screen.schema.json"`. VS Code, the JSON language server (Neovim, Helix, Zed) and JetBrains read this key with no settings.
- Do not write `.vscode/settings.json`. That file belongs to the project.
- A new `check` rule, `schema/stale`, reports an old copy.
- Later: a public URL, `$id`, and an entry in SchemaStore for `.demotime/screens/*.json`.

Limit: JetBrains, Zed and Helix were not run as programs. They use the same language service or the same keyword set.

### 2.7 Line numbers

- `JSON.parse` in Node 22 and 26 gives `(line L column C)` for a syntax error. The exception is "Unexpected end of JSON input".
- For rule problems, a scanner of 70 lines maps a JSON pointer to line and column. The draft is `/tmp/sc-schema-tooling/pointer-lines.mjs`. It gave the same result as `json-source-map` on 1469 pointers.
- Output of `check`: `file:line:column  rule  message`. Editors and agents both read this form.

### 2.8 Agents

- Each `description` in the schema is a writing rule ("One sentence. Say what the element does.").
- `examples` show a correct value.
- The gate for an agent is the output of `demotime check`, not the schema. Hand-written messages are better than validator messages (for example "Did you mean `selector`?").

Limit: this was not tested with an agent.

## 3. Checks that were run

| Check | Result |
|---|---|
| Ajv 2020, strict compile | OK |
| 36 cases, good and bad (`/tmp/sc-schema-final/neg.mjs`) | 0 unexpected results |
| 4 sandbox specs | 4 pass |
| 7 test fixtures | 6 pass, 1 fails (section 4) |
| `vscode-json-languageservice` 5.3.11, 5.7.2, 6.0.0-next.3 on a bad file | Same output in the 3 versions. 16 correct diagnostics with readable text |
| Same service on the 4 sandbox specs | 0 diagnostics |

## 4. Changes that are necessary

### 4.1 Sandbox specs

**None.** These 4 files are valid as they are:

- `sandbox/node/.demotime/screens/items.json`
- `sandbox/node/.demotime/screens/items-new.json`
- `sandbox/react/.demotime/screens/items.json`
- `sandbox/react/.demotime/screens/items-new.json`

Optional: add `"$schema": "../screen.schema.json"` to each file when the schema copy is there.

### 4.2 Test fixtures

`test/fixture/screens/demo.json`:

1. `annotations.save.permission.evidence` is a text. Change it to a list with 1 item.
2. `annotations.broken-role.selector` has a bad `role=` form. This is deliberate. Move it to a fixture for bad files, or exclude it in the parity test.

`test/proxy.test.js:28` has an inline spec `{"screen":"login"}` with no `match`. It tests the proxy only. No change.

### 4.3 Engine

1. Add `matchesPath` for `:name` and `/*` (section 2.3). Without it, the schema accepts values that the bar does not find.
2. Guard the bar against a root that is not an object, an annotation that is `null`, and `roles` that is not a list. These 3 crash the bar today.
3. Accept only a list for annotation evidence, or keep the tolerant reader (`src/bar.js:757`). Writer strict, reader tolerant.
4. Add `rule` and `path` to the problems of `checkTours` and `checkStates`.
5. Add the parity test.

## 5. Open decisions

Decisions with the largest effect are first.

| ID | Decision | Recommendation |
|---|---|---|
| D15 | `/*` is in the `match` pattern, but the bar and plan task 4 do not have it | Add `/*` to task 4. Or remove `/*` from the pattern until the bar has it. |
| D2 | `verified` without evidence: schema error or `check` rule | `check` rule, level `error*` (as in the CLI design). The adopter view prefers the schema. |
| D9 | Evidence in a different repository or at a URL | Not in version 1. Later: named roots in `config.json` (`api:src/x.js:10`). |
| D14 | Extension: `meta` object or `x-` keys | `meta`. |
| D1 | A note with no selector (a screen-level remark) | Not in version 1. Use `description`. |
| D4 | `match` as a list, hash routes, query string | Not in version 1. One file for each path. |
| D17 | `does` required | Yes. The engine today accepts an annotation without it. |
| D18 | Evidence: list only, or text also | List only. 1 fixture line changes. |
| D16 | devDependency: `ajv` or `@exodus/schemasafe` | `@exodus/schemasafe` (0 dependencies). `ajv` if you prefer the standard. |
| D10 | `$schema`: local copy or public URL | Local copy now. URL and SchemaStore after the first release. |
| D3 | Limits 12, 40, 60, 80 in the schema or only in `check` | In the schema. The editor then shows them during writing. |
| D12 | Step `short`: required or optional | Required (parity with `checkTours`). |
| D5 | A third permission value, `limited` | No. Put the detail in `rule`. |
| D6 | A review record `reviewed: {by, revision, date}` | No. `revision` plus version control history is sufficient. |
| D7 | `states` in version 1 of the schema | Yes, marked Experimental. |
| D8 | One charset for all names (permit `_` in tour and state IDs) | No change. Keep parity with the code. |
| D11 | `example` on an annotation | No. |
| D13 | Level of `key/unknown` | `error`. `meta` is the permitted place. |
| D19 | Draft label: 2020-12 or draft-07 | 2020-12. The subset also works as draft-07 if SchemaStore tooling needs it. |
