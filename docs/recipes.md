# WindowFind recipes

## Search two columns in a virtual table

A ticket can match in both its title and its owner. Give each cell its own search index so matches never cross the boundary between columns. Keep rendering and scrolling in ticket coordinates.

```tsx
import { useMemo } from 'react'
import { MatchText, useWindowFind, WindowFind } from '@xrs0/windowfind'

type Ticket = { id: string; title: string; owner: string }
const readCell = (value: string) => value

export function TicketSearch({ tickets, visible, scrollToRow }: {
  tickets: readonly Ticket[]
  visible: readonly number[]
  scrollToRow: (index: number) => void
}) {
  const cells = useMemo(
    () => tickets.flatMap(ticket => [ticket.title, ticket.owner]),
    [tickets],
  )
  const search = useWindowFind({
    items: cells,
    getText: readCell,
    defaultWholeWord: true,
    scrollToIndex: cell => scrollToRow(Math.floor(cell / 2)),
  })

  return <>
    <WindowFind search={search} label="Find a ticket title or owner" />
    <table>
      <thead><tr><th>Title</th><th>Owner</th></tr></thead>
      <tbody>{visible.map(row => (
        <tr key={tickets[row].id}>
          {[2 * row, 2 * row + 1].map(cell => (
            <td key={cell}>
              <MatchText text={cells[cell]} ranges={search.ranges(cell)} />
            </td>
          ))}
        </tr>
      ))}</tbody>
    </table>
  </>
}
```

Supply zero-based visible row indexes from your virtualizer. Update them with the same sorted or filtered ticket array. A match in each column counts as two matching cells. To count distinct tickets, use `new Set(search.matchingRows.map(i => Math.floor(i / 2))).size`.

## Show surrounding log lines once

For a review panel, include the line before and after each matching line. Adjacent hits share context, and several occurrences on one line produce a single button. Here the search input array has one entry per log line.

```tsx
import type { FindController } from '@xrs0/windowfind'

export function ContextLines({ lines, search }: {
  lines: readonly string[]
  search: FindController
}) {
  const context = new Set<number>()
  const hits = new Set(search.matchingRows)
  for (const i of hits) {
    for (let j = Math.max(0, i - 1); j <= Math.min(lines.length - 1, i + 1); j++) {
      context.add(j)
    }
  }

  return <ol aria-label="Matches with context">
    {Array.from(context, i => (
      <li key={i} value={i + 1}>
        {hits.has(i) ? (
          <button type="button" onClick={() => search.jumpToRow(i)}
            aria-current={search.activeMatch?.index === i || undefined}>
            Show line {i + 1} · {lines[i]}
          </button>
        ) : <code>{lines[i]}</code>}
      </li>
    ))}
  </ol>
}
```

Keep focus on the button while the log scrolls. A visible line number gives identical messages distinct accessible names. For broad queries, page the list of matching rows before expanding context.
