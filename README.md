[![WindowFind — A brass telescope singles out a lit window in a vast building](assets/cover.webp)](https://xrs0.github.io/windowfind/)

<h3 align="center">Find a row before React mounts it.</h3>

<p align="center"><strong><a href="https://xrs0.github.io/windowfind/">Live demo</a></strong> &nbsp; · &nbsp; <a href="https://github.com/XRS0/windowfind/releases/download/v0.2.0/windowfind.html">Offline HTML</a> &nbsp; · &nbsp; <a href="#install">Install</a> &nbsp; · &nbsp; <a href="docs/recipes.md">Recipes</a> &nbsp; · &nbsp; <a href="demo/main.tsx">Example app</a> &nbsp; · &nbsp; <a href="https://github.com/XRS0/windowfind/releases/tag/v0.2.0">v0.2.0</a></p>

WindowFind searches the strings behind a virtualized list. Your virtualizer scrolls to the result, and the matching text lights up when the row appears.

[![WindowFind jumps across 50,000 log entries and narrows retry matches by case and whole words.](assets/preview.gif)](https://xrs0.github.io/windowfind/)

## Try it

The sample log has 50,000 entries. The search starts on the first `$ORDER-771` at line 37. Focus the search field and press **Enter** twice. You'll jump to line 824 and then to 49,997. **Shift + Enter** goes back. **Escape** closes the panel and focuses its trigger. The browser's own Find shortcut still works.

Select **retry** to compare six occurrences across five lines. Enable **Match case** to keep four lowercase results. Add **Whole words** to exclude `retrying`, leaving three hits on two lines. Select a line number below the table to revisit a hit, or click the narrow overview on the right to find the nearest match.

### Keyboard

| Within the search input | Action |
| --- | --- |
| Enter or Arrow Down | Next match |
| Shift + Enter or Arrow Up | Previous match |
| Page Up / Page Down | First / last match |
| Escape | Close the bar and focus its trigger |

The demo searches message text. Times, row numbers and source names are metadata. **Copy line** copies the entire active log entry, including time and source, when the browser permits clipboard writes. Clearing the query leaves the viewport where it is.

## Integration recipes

Search a two-column table or show context around matching log lines without repeating neighbors. [Open both recipes](docs/recipes.md) or inspect the [component source](src/index.tsx).

## Install

Use the release tarball in a React 18 or 19 app.

```sh
npm install https://github.com/XRS0/windowfind/releases/download/v0.2.0/xrs0-windowfind-0.2.0.tgz
```

## Run locally

Use Node.js 22.12+ and npm. The demo reads the source directly.

```sh
git clone https://github.com/XRS0/windowfind.git
cd windowfind
npm install
npm run dev
```

`npm run build` generates `dist/index.js`, TypeScript declarations and the optional stylesheet. `npm run build:demo` writes the standalone example to `site/`.

## Use in a React app

For a local change, build the library, run `npm pack` and install the generated tarball in your consuming app.

```tsx
import { WindowFind, useWindowFind, MatchText } from '@xrs0/windowfind'
import '@xrs0/windowfind/style.css'

const getText = (line: string) => line

type LogProps = {
  lines: string[]
  visibleIndices: number[]
  scrollToIndex: (index: number) => void
}

export function Log({ lines, visibleIndices, scrollToIndex }: LogProps) {
  const search = useWindowFind({ items: lines, getText, scrollToIndex })
  return (
    <>
      <WindowFind search={search} />
      {visibleIndices.map(index => (
        <div key={index}>
          <MatchText text={lines[index]} ranges={search.ranges(index)} />
        </div>
      ))}
    </>
  )
}
```

Keep your existing spacer, row measurement and scrolling logic. Give `MatchText` the same string that `getText` returns. Indices always refer to the full input array.

## API

| Hook input | Meaning |
| --- | --- |
| `items` | All loaded rows in display order. Replace the array when content changes. |
| `getText(item, index)` | Returns a plain string. Keep this function stable to reuse search results. |
| `scrollToIndex(index)` | Called for the active hit. Choose the alignment in your virtualizer. |
| `defaultQuery`, `defaultOpen` | Initial query and panel visibility. Defaults are an empty string and `true`. |
| `defaultMatchCase`, `defaultWholeWord` | Initial search rules. Both default to `false`. |

For a custom toolbar use `query`, `setQuery`, `open`, `setOpen`, `matches`, `activeIndex` and `jump(n)`. Navigation wraps in either direction. A match has a zero-based row `index`, inclusive `start` and exclusive `end`. The active match index is `-1` when nothing matches. `ranges(index)` returns the spans in a row with an `active` flag.

### Build a custom search bar

```tsx
const search = useWindowFind({
  items: lines, getText, scrollToIndex,
  defaultQuery: 'retry', defaultWholeWord: true,
})

const hit = search.activeMatch
const label = hit ? `Line ${hit.index + 1}, column ${hit.start + 1}` : 'No result'

// From a minimap click at 78% of the list
const jumpNearEnd = () => search.jumpToRow(0.78 * (lines.length - 1))
```

- `next()` and `previous()` step through occurrences, including multiple hits in the same row. Calling `jump(activeIndex)` recenters a hit after manual scrolling.
- `matchingRows` is a sorted array of distinct row indices. `jumpToRow(row)` finds the nearest matching row by binary search and selects its first hit. Ties favor the earlier row.
- Read `matchCase` and `wholeWord` and call `setMatchCase(boolean)` or `setWholeWord(boolean)` from your own toggles. Query or rule changes restart at the first result.
- `<WindowFind search={search} showOptions={false} />` hides the built-in option buttons. Your host controls can still change the rules.

### Search outside a component

```ts
import { findMatches } from '@xrs0/windowfind'

const hits = findMatches(
  ['retry now', 'retrying', 'RETRY', 'please retry'],
  line => line, 'retry', { wholeWord: true, matchCase: true },
)
// [{ index: 0, start: 0, end: 5 }, { index: 3, start: 7, end: 12 }]
```

The optional stylesheet reads `--wf-accent`, `--wf-active-ink`, `--wf-hit`, `--wf-ink`, `--wf-bg` and `--wf-border` from the surrounding element.

## Scope

Search is synchronous and literal, with case-insensitive Unicode matching by default. Whole-word mode checks the characters before and after the entire query. Letters, digits, combining marks and connector punctuation such as underscores are word characters. This boundary rule does not perform language-specific tokenization. Offsets and demo columns use UTF-16 code units, matching JavaScript string slicing.

The hook scans the loaded rows when data, the text extractor or search settings change. Matches do not overlap or span rows. The index stores one entry per hit plus one interval per matching row. Calling `ranges(index)` reads only hits in that row. The hook never requests pages, changes filters or installs a global keyboard listener.
