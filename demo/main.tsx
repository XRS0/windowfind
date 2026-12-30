import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, ArrowUpToLine, Check, ChevronLeft, ChevronRight, Copy, FileText, Github, ScanSearch, Search } from 'lucide-react'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { MatchText, useWindowFind, WindowFind } from '../src'
import '../src/style.css'
import './app.css'

const sample = '$ORDER-771'
const targets = new Map([
  [37, sample + '   received · waiting for confirmation'],
  [824, sample + '   confirmed · assigned to delivery'],
  [49_997, sample + '   delivered · receipt archived'],
  [419, 'retry policy updated · retry in 30s'],
  [2168, 'Retry scheduled for next batch'],
  [20357, 'retrying after timeout'],
  [39148, 'RETRY complete'],
  [48220, 'retry budget reset'],
])
const actions = [
  'snapshot saved to cold storage', 'queue drained', 'received a new message',
  'cache invalidated', 'worker ready', 'opened connection', 'delivered receipt',
  'waiting for next batch', 'dispatch complete', 'checkpoint written',
]
const sources = ['worker', 'gateway', 'ledger', 'outbox', 'cache']
const rows = Array.from({ length: 50_000 }, (_, i) => {
  const ms = (i * 3_271) % 86_400_000
  const time = new Date(ms).toISOString().slice(11, 23)
  const target = targets.get(i + 1)
  const text = target ?? '[evt-' + String((i * 7919) % 100_000).padStart(5, '0') + ']  ' +
    actions[(i * 17 + Math.floor(i / 9)) % actions.length]
  return { time, source: target ? 'orders' : sources[(i * 3 + Math.floor(i / 7)) % sources.length], text }
})
const getText = (row: typeof rows[number]) => row.text
const number = (n: number) => n.toLocaleString('en-US')
const windowSize = 20
const lastTop = rows.length - windowSize

function App() {
  const viewport = useRef<HTMLDivElement>(null)
  const [start, setStart] = useState(0)
  const [rowHeight, setRowHeight] = useState(26)
  const [copied, setCopied] = useState('')
  const [copyError, setCopyError] = useState(false)

  function scrollToIndex(index: number) {
    const node = viewport.current
    if (!node) return
    const next = Math.min(lastTop, Math.max(0, index - Math.floor(windowSize / 2)))
    node.scrollTop = next * rowHeight
    node.scrollLeft = 0
    setStart(next)
  }
  const search = useWindowFind({ items: rows, getText, scrollToIndex, defaultQuery: sample })
  const hit = search.activeMatch
  const current = hit ? rows[hit.index] : null
  const entry = current ? [current.time, current.source, current.text].join('  ') : ''
  async function copy() {
    try {
      await navigator.clipboard.writeText(entry)
      setCopied(entry)
      setCopyError(false)
    } catch { setCopyError(true) }
  }
  function preset(value: string) {
    search.setOpen(true)
    search.setMatchCase(false)
    search.setWholeWord(false)
    search.setQuery(value)
    if (search.query === value && search.activeIndex === 0) scrollToIndex(search.matches[0].index)
  }
  useLayoutEffect(() => {
    const onResize = () => {
      const offset = window.innerWidth > 760 ? 342 : 401
      const h = Math.max(22, Math.min(34, Math.floor((window.innerHeight - offset) / windowSize)))
      setRowHeight(h)
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useLayoutEffect(() => {
    viewport.current!.scrollTop = start * rowHeight
  }, [rowHeight])
  useLayoutEffect(() => {
    const node = viewport.current!
    const mark = node.querySelector<HTMLElement>('mark[data-active="true"]')
    if (!mark) return
    const right = mark.getBoundingClientRect().right - node.getBoundingClientRect().left
    if (right > node.clientWidth) node.scrollLeft += right - node.clientWidth + 18
  }, [hit?.index, hit?.start, start])

  const end = Math.min(rows.length, start + windowSize)
  const active = hit?.index
  const tickRows = useMemo(() => [...new Set(search.matchingRows.map(i => Math.floor(i / 100)))], [search.matchingRows])
  const first = Math.max(0, Math.min(search.matches.length - 5, search.activeIndex - 2))
  return (
    <main>
      <header>
        <div className="brand"><ScanSearch size={25} />WindowFind</div>
        <a href="https://github.com/XRS0/windowfind"><Github size={16}/>GitHub</a>
      </header>
      <div className="bar">
        <div className="filename">
          <h1>Event explorer</h1>
          <span>{number(rows.length)} entries · {end - start} rendered</span>
        </div>
        <div className="tools">
          <div className="find-box">
            {search.open && <Search className="magnifier" size={16} aria-hidden />}
            <WindowFind search={search} label="Find in messages" />
          </div>
          <div className="tip">
            <div className="presets">
              <span>Try</span>{[sample, 'retry', 'cache'].map(value => <button key={value} type="button"
                onClick={() => preset(value)}>{value}</button>)}
            </div>
            <span>Enter next · Shift + Enter previous</span>
          </div>
        </div>
      </div>
      <section aria-label="Event log" className="log">
        <div className="strip">
          <div><FileText size={14} />orders.log</div>
          <div className="pager">
            <span>Rows {number(start + 1)}–{number(end)}</span>
            <button onClick={() => scrollToIndex(0)} aria-label="First rows" title="First rows"><ArrowUpToLine size={16}/></button>
            <button onClick={() => scrollToIndex(rows.length - 1)} aria-label="Last rows" title="Last rows"><ArrowDownToLine size={16}/></button>
          </div>
        </div>
        <div className="body">
          <div className="viewport" tabIndex={0} role="region" aria-label="Scrollable log"
            ref={viewport} style={{ height: windowSize * rowHeight }}
            onScroll={e => setStart(Math.max(0, Math.min(lastTop, Math.floor(e.currentTarget.scrollTop / rowHeight))))}>
            <div className="space" style={{ height: rows.length * rowHeight }}>
              <div className="page" style={{ top: start * rowHeight }}>
                {rows.slice(start, end).map((row, i) => {
                  const index = start + i
                  return <div key={index} className={'row' + (index === active ? ' active' : '')} style={{height: rowHeight}}>
                    <span className="n">{index + 1}</span><span className="time">{row.time}</span>
                    <span className="source">{row.source}</span>
                    <span className="msg"><MatchText text={row.text} ranges={search.ranges(index)} /></span>
                  </div>
                })}
              </div>
            </div>
          </div>
          <div className="map" aria-hidden="true" data-enabled={!!hit} onClick={e => {
            const rect = e.currentTarget.getBoundingClientRect()
            search.jumpToRow((e.clientY - rect.top) / rect.height * rows.length)
          }}>
            {tickRows.map(bin => <i key={bin} style={{top: (bin / 5) + '%'}} />)}
            <b style={{top: Math.min(99, start / rows.length * 100) + '%'}} />
          </div>
        </div>
        <footer>
          <span>{hit ? 'Line ' + number(hit.index + 1) + ' · Column ' + (hit.start + 1) :
            search.query && search.open ? 'No matching messages' : 'Search message text'}</span>
          <span>{search.matchCase ? 'Match case' : 'Ignore case'} · {search.wholeWord ? 'Whole words' : 'Literal'}</span>
        </footer>
      </section>
      <div className="navigator">
        {hit ? <>
          <span className="match-label">{number(search.matchingRows.length)} matching {search.matchingRows.length === 1 ? 'line' : 'lines'}</span>
          <div className="locations" role="group" aria-label="Jump to match">
            <button onClick={search.previous} aria-label="Previous result"><ChevronLeft size={16}/></button>
            {search.matches.slice(first, first + 5).map((m,i)=><button key={first + i}
              onClick={() => search.jump(first + i)} aria-current={first + i === search.activeIndex ? 'true' : undefined}
              aria-label={'Line ' + (m.index + 1) + ', column ' + (m.start + 1)}
              title={'Column ' + (m.start + 1)}>#{number(m.index + 1)}
                {search.ranges(m.index).length > 1 && ' · ' + (m.start + 1)}
              </button>)}
            <button onClick={search.next} aria-label="Next result"><ChevronRight size={16}/></button>
          </div>
          <button className="copy" onClick={copy} disabled={copyError} aria-live="polite">
            {copied === entry ? <Check size={15}/> : <Copy size={15}/>}
            {copyError ? 'Copy unavailable' : copied === entry ? 'Copied' : 'Copy line'}
          </button>
        </> : <span>{search.open && search.query ? 'Try another phrase or turn off a search option.' :
          'Choose a sample query above to jump between lines.'}</span>}
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App/>)
