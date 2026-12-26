import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

const useCommit = typeof window === 'undefined' ? useEffect : useLayoutEffect

export type Match = { index: number; start: number; end: number }
export type MatchRange = { start: number; end: number; active: boolean }
export type FindOptions<T> = {
  items: readonly T[]
  getText: (item: T, index: number) => string
  scrollToIndex: (index: number) => void
  defaultQuery?: string
  defaultOpen?: boolean
}
export type FindController = {
  open: boolean
  setOpen: (open: boolean) => void
  query: string
  setQuery: (query: string) => void
  matches: readonly Match[]
  activeIndex: number
  jump: (index: number) => void
  ranges: (index: number) => MatchRange[]
}

export function useWindowFind<T>({
  items, getText, scrollToIndex, defaultQuery = '', defaultOpen = true,
}: FindOptions<T>): FindController {
  const [query, changeQuery] = useState(defaultQuery)
  const [open, setOpen] = useState(defaultOpen)
  const [cursor, setCursor] = useState({ items, index: 0 })
  const scroll = useRef(scrollToIndex)
  useCommit(() => { scroll.current = scrollToIndex }, [scrollToIndex])

  // An immutable replacement invalidates the cursor, even for equal-length lists.

  const { matches, byRow } = useMemo(() => {
    const matches: Match[] = []
    const byRow = new Map<number, number[]>()
    if (query && open) {
      const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu')
      items.forEach((item, index) => {
        const text = getText(item, index)
        pattern.lastIndex = 0
        let hit: RegExpExecArray | null
        while ((hit = pattern.exec(text)) !== null) {
          const positions = byRow.get(index) ?? []
          positions.push(matches.length)
          byRow.set(index, positions)
          matches.push({ index, start: hit.index, end: hit.index + hit[0].length })
        }
      })
    }
    return { matches, byRow }
  }, [items, getText, query, open])

  const activeIndex = matches.length ? (cursor.items === items && cursor.index < matches.length ? cursor.index : 0) : -1
  const active = matches[activeIndex]
  useCommit(() => {
    if (active) scroll.current(active.index)
  }, [query, items, activeIndex, active?.index, active?.start])

  function jump(index: number) {
    if (!matches.length || !Number.isInteger(index)) return
    const n = matches.length
    setCursor({ items, index: ((index % n) + n) % n })
  }

  return {
    query, open, setOpen, matches, jump, activeIndex,
    setQuery(value) {
      changeQuery(value)
      setCursor({ items, index: 0 })
    },
    ranges(index) {
      return (byRow.get(index) ?? []).map(i => ({
        start: matches[i].start, end: matches[i].end, active: i === activeIndex,
      }))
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

export function WindowFind({ search, label = 'Find in list' }: {
  search: FindController
  label?: string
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
      if (e.nativeEvent.isComposing) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        search.setOpen(false)
      } else if (e.key === 'Enter' && e.target === input.current) {
        e.preventDefault()
        search.jump(search.activeIndex + (e.shiftKey ? -1 : 1))
      }
    }}>
      <input ref={input} type="text" aria-label={label} placeholder={label} autoComplete="off"
        spellCheck={false} value={search.query} onFocus={e => e.currentTarget.select()}
        onChange={e => search.setQuery(e.target.value)} />
      <span className="wf-count" role="status" aria-live="polite" aria-atomic="true">{count}</span>
      <button type="button" aria-label="Previous match" title="Previous match (Shift + Enter)" disabled={!total}
        onClick={() => search.jump(search.activeIndex - 1)}>↑</button>
      <button type="button" aria-label="Next match" title="Next match (Enter)" disabled={!total}
        onClick={() => search.jump(search.activeIndex + 1)}>↓</button>
      <button type="button" aria-label="Close search" title="Close search (Escape)"
        onClick={() => search.setOpen(false)}>×</button>
    </div>
  )
}
