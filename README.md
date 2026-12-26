![WindowFind searches messages beyond the rows currently on screen](assets/cover.webp)

# WindowFind

Find a log entry before it mounts. WindowFind searches the strings in your React list, tells your virtualizer where to scroll, and highlights each match when its row appears.

**[Open the live demo](https://xrs0.github.io/windowfind/)** · [Source](src/index.tsx) · [Example app](demo/main.tsx)

![WindowFind jumps to three matches across 50,000 log entries](assets/demo.gif)


## Try it

The sample log has 50,000 entries. The search starts on the first `$ORDER-771` at line 37. Focus the search field and press **Enter** twice. You'll jump to line 824 and then to 49,997. **Shift + Enter** goes back. **Escape** closes the panel and focuses its trigger. The browser's own Find shortcut still works.

Try `[evt-` to see a literal bracket search, or type a string that isn't in the log. Clearing the query leaves the viewport where it is.

## Install

Use the release tarball in a React 18 or 19 app.

```sh
npm install https://github.com/XRS0/windowfind/releases/download/v0.1.0/xrs0-windowfind-0.1.0.tgz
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

For a custom toolbar use `query`, `setQuery`, `open`, `setOpen`, `matches`, `activeIndex` and `jump(n)`. Navigation wraps in either direction. A match has a zero-based row `index`, inclusive `start` and exclusive `end`. The active match index is `-1` when nothing matches. `ranges(index)` returns the spans in a row with an `active` flag.

The optional stylesheet reads `--wf-accent`, `--wf-active-ink`, `--wf-hit`, `--wf-ink`, `--wf-bg` and `--wf-border` from the surrounding element.

## Scope

Search is synchronous, case-insensitive and literal. Matches do not overlap or span rows. The hook searches loaded data only. It never requests more rows, changes the host's filter or installs a global keyboard listener.
