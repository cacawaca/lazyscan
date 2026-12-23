# lazyscan

![lazyscan: The code your assistant did not finish](docs/cover.svg)

**The assistant said "done", but somewhere in the diff it wrote `// ... rest of the code remains unchanged` over your code.**

[Русская версия](README.ru.md)

lazyscan finds the unfinished parts that AI assistants leave behind: code replaced by a comment, functions that return a made-up value, invented API keys and users, errors swallowed by an empty `catch`.

```console
$ npx github:cacawaca/lazyscan
src/users.ts:3  error  placeholder-value
    const API_KEY = 'your-api-key-here';
    A made-up value is used as a real one. Read it from configuration.

src/users.ts:10  warning  simplified
    // In a real application, you would fetch this from the database
    The comment says that the real implementation is missing.

src/users.ts:26  warning  placeholder-return
    return true; // placeholder
    Returns a made-up value instead of computing it.

src/users.ts:29  error  elided-code
    // ... rest of the code remains unchanged ...
    Code was replaced by a comment. Restore the original lines.
...
5 errors, 4 warnings in 1 file (1 file checked)
```

No dependencies, no network, no model calls. Needs Node.js 20 or newer.

## Usage

```bash
npx github:cacawaca/lazyscan src              # a folder or files, default: the current folder
npx github:cacawaca/lazyscan --diff           # only lines you have not committed yet
npx github:cacawaca/lazyscan --diff main      # only lines added since branching off main
```

`--diff` is the useful one in daily work and in CI: old problems stay quiet, new ones fail the check.

## What it finds

| Rule | Level | Examples |
| :- | :- | :- |
| `elided-code` | error | `// ... existing code ...`, `# rest of the function stays the same` |
| `deferred` | error | `// TODO: implement validation`, `// your logic goes here` |
| `not-implemented` | error | a function that only throws "Not implemented", `NotImplementedException`, `todo!()` |
| `placeholder-value` | error | `"your-api-key"`, `"changeme"`, `"https://api.example.com/v1"` |
| `simplified` | warning | `// In a real application, you would ...`, `// for demo purposes` |
| `placeholder-return` | warning | `return true; // placeholder` |
| `mock-data` | warning | `const mockUsers = [`, "Lorem ipsum" text |
| `empty-catch` | warning | `catch (e) {}`, `except Exception: pass`, `.catch(() => {})` |
| `commented-code` | warning | four or more lines of commented-out code |
| `disabled-lint` | warning | `eslint-disable` or `# noqa` without a rule name or a reason |

Comments are understood in English and Russian. Languages: JavaScript, TypeScript, JSX, Vue, Svelte, Python, C#, Java, Go, Rust, Kotlin, Swift, Dart, PHP, Ruby, C and C++, plus comment rules for shell, SQL, Lua, CSS and HTML.

## What it does not report

- Text inside strings: only real comments are read as comments.
- `NotImplementedError` in a Python class method: that is how abstract methods are written.
- An empty `catch` with a comment, with a name like `ignored`, or for one specific exception type.
- `placeholder="you@example.com"`, comparisons like `key === "your-api-key"`, base URLs in `new URL(path, "http://example.com")`.
- In tests, examples, fixtures and docs folders, everything except `elided-code` and `deferred`.
- Markdown, YAML, generated and minified files, `node_modules`, `dist` and similar folders.

As a check, lazyscan was run on code people have maintained for years. In the Python standard library (1,837 files) it reported fewer than 60 lines, mostly `except Exception: pass` and bare `# type: ignore`.

## Options

| Option | Effect |
| :- | :- |
| `--errors` | report only errors |
| `--only a,b` / `--skip a,b` | choose rules |
| `--json` | machine-readable output |
| `// lazyscan: ignore` | in a comment: skip this line and the next one; rule names may follow |
| `// lazyscan: ignore-file` | skip the file |

Exit codes: 0 nothing found, 1 something found, 2 bad usage or unreadable input.

## Limits

- It recognises wording and shape, not meaning. A wrong function without a suspicious comment looks fine to it.
- `TODO: implement ...` written by a person is reported too. Outside of `--diff` expect some of those in old code.
- A finding is a question, not a verdict: some empty `catch` blocks are right. Say why in a comment, and it goes quiet.

## Related

[sloplens](https://github.com/giolabs/sloplens) covers more ground for TypeScript, JavaScript, Python and Rust: it also finds elided code, and adds type escapes, duplicated blocks, a 0-100 score and Claude Code hooks. If you want a broad quality check in those languages, use it. lazyscan is narrower (only missing or faked work), and also reads C#, Java, Go, Kotlin, Swift, PHP and Russian comments.

If you only need empty blocks and warning comments in JavaScript, ESLint's `no-empty` and `no-warning-comments` do that inside your existing setup.

<!-- family -->
## More tools

Small, no dependencies, one job each.

| | |
| :- | :- |
| **Saving tokens** | [bigreads](https://github.com/cacawaca/bigreads) · [cachebreak](https://github.com/cacawaca/cachebreak) · [codeskim](https://github.com/cacawaca/codeskim) · [ctxbill](https://github.com/cacawaca/ctxbill) · [jsonslim](https://github.com/cacawaca/jsonslim) · [schemabrief](https://github.com/cacawaca/schemabrief) · [abbench](https://github.com/cacawaca/abbench) |
| **Design** | [a11ypeek](https://github.com/cacawaca/a11ypeek) · [contrastfix](https://github.com/cacawaca/contrastfix) · [darkgap](https://github.com/cacawaca/darkgap) · [design-direction](https://github.com/cacawaca/design-direction) · [huekit](https://github.com/cacawaca/huekit) · [offgrid](https://github.com/cacawaca/offgrid) · [sloplook](https://github.com/cacawaca/sloplook) · [spriteproof](https://github.com/cacawaca/spriteproof) |
| **Safety** | [hiddenink](https://github.com/cacawaca/hiddenink) · [redactpipe](https://github.com/cacawaca/redactpipe) · [skillguard](https://github.com/cacawaca/skillguard) · [staylane](https://github.com/cacawaca/staylane) |
| **Code and agents** | [shiftbook](https://github.com/cacawaca/shiftbook) · [agentsync](https://github.com/cacawaca/agentsync) · [diffdesk](https://github.com/cacawaca/diffdesk) · [envgap](https://github.com/cacawaca/envgap) · [ghostimport](https://github.com/cacawaca/ghostimport) · [handoff](https://github.com/cacawaca/handoff) · [realapi](https://github.com/cacawaca/realapi) · [truexit](https://github.com/cacawaca/truexit) · [winwise](https://github.com/cacawaca/winwise) |
| **Building AI apps** | [anytoken](https://github.com/cacawaca/anytoken) · [fakellm](https://github.com/cacawaca/fakellm) · [jsonmend](https://github.com/cacawaca/jsonmend) · [mcpcheck](https://github.com/cacawaca/mcpcheck) · [mdchunk](https://github.com/cacawaca/mdchunk) · [minieval](https://github.com/cacawaca/minieval) · [sturdyfetch](https://github.com/cacawaca/sturdyfetch) |
| **Text and data** | [csvpeek](https://github.com/cacawaca/csvpeek) · [deslop](https://github.com/cacawaca/deslop) · [i18ngap](https://github.com/cacawaca/i18ngap) · [keepaccents](https://github.com/cacawaca/keepaccents) · [readmeproof](https://github.com/cacawaca/readmeproof) · [texttraps](https://github.com/cacawaca/texttraps) · [srtcheck](https://github.com/cacawaca/srtcheck) |
<!-- /family -->

## License

MIT
