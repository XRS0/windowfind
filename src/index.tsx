import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

const useCommit = typeof window === 'undefined' ? useEffect : useLayoutEffect

export type Match = { index: number; start: number; end: number }
export type MatchRange = { start: number; end: number; active: boolean }
export type MatchOptions = {
  matchCase?: boolean
  wholeWord?: boolean
}
export type FindOptions<T> = {
  items: readonly T[]
  getText: (item: T, index: number) => string
  scrollToIndex: (index: number) => void
  defaultQuery?: string
  defaultOpen?: boolean
  defaultMatchCase?: boolean
  defaultWholeWord?: boolean
}
export type FindController = {
  open: boolean
  setOpen: (open: boolean) => void
  query: string
  setQuery: (query: string) => void
  matchCase: boolean
  setMatchCase: (matchCase: boolean) => void
  wholeWord: boolean
  setWholeWord: (wholeWord: boolean) => void
  matches: readonly Match[]
  matchingRows: readonly number[]
  activeIndex: number
  activeMatch: Match | undefined
  jump: (index: number) => void
  jumpToRow: (row: number) => void
  next: () => void
  previous: () => void
  ranges: (index: number) => MatchRange[]
}

/** Search the strings as-is. Offsets are UTF-16 indices into the original text. */
export function findMatches<T>(
  items: readonly T[], getText: FindOptions<T>['getText'], query: string,
  { matchCase = false, wholeWord = false }: MatchOptions = {},
): Match[] {
  const matches: Match[] = []
  if (!query) return matches
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const word = '[\\p{L}\\p{N}\\p{M}\\p{Pc}]'
  const pattern = new RegExp(
    wholeWord ? '(?<!' + word + ')' + literal + '(?!' + word + ')' : literal,
    matchCase ? 'gu' : 'giu',
  )
  items.forEach((item, index) => {
    const text = getText(item, index)
    pattern.lastIndex = 0
    let hit: RegExpExecArray | null
    while ((hit = pattern.exec(text)) !== null) {
      matches.push({ index, start: hit.index, end: hit.index + hit[0].length })
    }
  })
  return matches
}

// One interval per matching row. A long row can hold many hits.
function indexRows(matches: Match[]) {
  const byRow = new Map<number, { from: number; to: number }>()
  matches.forEach(({ index }, i) => {
    const span = byRow.get(index)
    if (span) span.to = i + 1
    else byRow.set(index, { from: i, to: i + 1 })
  })
  return { byRow, matchingRows: [...byRow.keys()] }
}

export function useWindowFind<T>({
  items, getText, scrollToIndex, defaultQuery = '', defaultOpen = true,
  defaultMatchCase = false, defaultWholeWord = false,
}: FindOptions<T>): FindController {
  const [query, changeQuery] = useState(defaultQuery)
  const [open, changeOpen] = useState(defaultOpen)
  const [matchCase, changeCase] = useState(defaultMatchCase)
  const [wholeWord, changeWord] = useState(defaultWholeWord)
  const [cursor, setCursor] = useState({ items, index: 0 })
  const scroll = useRef(scrollToIndex)
  useCommit(() => { scroll.current = scrollToIndex }, [scrollToIndex])

  const { matches, byRow, matchingRows } = useMemo(() => {
    const matches = open ? findMatches(items, getText, query, { matchCase, wholeWord }) : []
    return { matches, ...indexRows(matches) }
  }, [items, getText, query, open, matchCase, wholeWord])

  const activeIndex = matches.length ? (cursor.items === items && cursor.index < matches.length ? cursor.index : 0) : -1
  const active = matches[activeIndex]
  useCommit(() => {
    if (active) scroll.current(active.index)
  }, [query, items, matchCase, wholeWord, activeIndex, active?.index, active?.start])

  function jump(index: number) {
    if (!matches.length || !Number.isInteger(index)) return
    const n = matches.length
    const wrapped = ((index % n) + n) % n
    // A user may scroll away from an active hit. Repeat jumps recenter it.
    if (wrapped === activeIndex) scroll.current(matches[wrapped].index)
    else setCursor({ items, index: wrapped })
  }

  function jumpToRow(row: number) {
    if (!matches.length || !Number.isFinite(row)) return
    let low = 0, high = matchingRows.length
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      if (matchingRows[mid] < row) low = mid + 1
      else high = mid
    }
    const before = matchingRows[low - 1]
    const after = matchingRows[low]
    const nearest = after === undefined || (before !== undefined && row - before <= after - row) ? before : after
    jump(byRow.get(nearest)!.from)
  }

  function reset() { setCursor({ items, index: 0 }) }
  return {
    query, open, matches, matchingRows, jump, jumpToRow, activeIndex, activeMatch: active, matchCase, wholeWord,
    setOpen(value) { changeOpen(value) },
    setQuery(value) { changeQuery(value); reset() },
    setMatchCase(value) { changeCase(value); reset() },
    setWholeWord(value) { changeWord(value); reset() },
    next: () => jump(activeIndex + 1),
    previous: () => jump(activeIndex - 1),
    ranges(index) {
      const span = byRow.get(index)
      const result: MatchRange[] = []
      if (span) for (let i = span.from; i < span.to; i++) {
        result.push({ start: matches[i].start, end: matches[i].end, active: i === activeIndex })
      }
      return result
    },
  }
}

export function MatchText({ text, ranges }: { text: string; ranges: readonly MatchRange[] }) {
  if (!ranges.length) return <>{text}</>
  return (
    <>
      {ranges.map(({ start, end, active }, i) => (
        <Fragment key={start}>
          {text.slice(i ? ranges[i - 1].end : 0, start)}
          <mark className="wf-match" data-active={active}>{text.slice(start, end)}</mark>
        </Fragment>
      ))}
      {text.slice(ranges[ranges.length - 1].end)}
    </>
  )
}

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
}

export function WindowFind({ search, label = 'Find in list', showOptions = true }: {
  search: FindController
  label?: string
  showOptions?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const previous = useRef(search.open)
  useCommit(() => {
    if (previous.current !== search.open) {
      if (search.open) input.current?.select()
      else trigger.current?.focus({ preventScroll: true })
      previous.current = search.open
    }
  }, [search.open])
  const total = search.matches.length
  const count = total ? (search.activeIndex + 1) + ' of ' + total : search.query ? 'No matches' : ''
  if (!search.open) {
    return <button type="button" className="wf-reopen" ref={trigger} onClick={() => search.setOpen(true)}>{label}</button>
  }
  return (
    <div role="search" aria-label={label} className="wf-search" onKeyDown={e => {
      if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        search.setOpen(false)
      } else if (e.target === input.current) {
        if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          if (e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey)) search.previous()
          else search.next()
        } else if (e.key === 'PageDown' || e.key === 'PageUp') {
          e.preventDefault()
          search.jump(e.key === 'PageUp' ? 0 : -1)
        }
      }
    }}>
      <input ref={input} type="text" aria-label={label} placeholder={label} autoComplete="off"
        spellCheck={false} value={search.query} onFocus={e => e.currentTarget.select()}
        onChange={e => search.setQuery(e.target.value)} />
      {showOptions && <div className="wf-options">
        <button type="button" aria-label="Match case" title="Match case" aria-pressed={search.matchCase}
          onClick={() => search.setMatchCase(!search.matchCase)}>Aa</button>
        <button type="button" aria-label="Whole words" title="Whole words" aria-pressed={search.wholeWord}
          onClick={() => search.setWholeWord(!search.wholeWord)}><span>ab</span></button>
      </div>}
      <span className="wf-count" role="status" aria-live="polite" aria-atomic="true">{count}</span>
      <button type="button" aria-label="Previous match" title="Previous match (Shift + Enter)" disabled={!total}
        onClick={search.previous}><Icon path="M10 17V3M4 9l6-6 6 6"/></button>
      <button type="button" aria-label="Next match" title="Next match (Enter)" disabled={!total}
        onClick={search.next}><Icon path="M10 3v14m-6-6 6 6 6-6"/></button>
      <button type="button" aria-label="Close search" title="Close search (Escape)"
        onClick={() => search.setOpen(false)}><Icon path="M4 4l12 12M4 16 16 4"/></button>
    </div>
  )
}
