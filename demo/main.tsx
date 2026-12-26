import { useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, ArrowUpToLine, FileText, Github, ScanSearch, Search } from 'lucide-react'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { MatchText, useWindowFind, WindowFind } from '../src'
import '../src/style.css'
import './app.css'

const sample = '$ORDER-771'
const targets = new Map([
  [37, 'received · waiting for confirmation'],
  [824, 'confirmed · assigned to delivery'],
  [49_997, 'delivered · receipt archived'],
])
const actions = [
  'snapshot saved to cold storage', 'queue drained', 'received a new message',
  'cache invalidated', 'worker ready', 'opened connection', 'delivered receipt',
  'waiting for next batch', 'dispatch complete', 'retry scheduled',
]
const sources = ['worker', 'gateway', 'ledger', 'outbox', 'cache']
const rows = Array.from({ length: 50_000 }, (_, i) => {
  const ms = (i * 3_271) % 86_400_000
  const time = new Date(ms).toISOString().slice(11, 23)
  const target = targets.get(i + 1)
  const text = target ? sample + '   ' + target :
    '[evt-' + String((i * 7919) % 100_000).padStart(5, '0') + ']  ' + actions[(i * 17 + Math.floor(i / 9)) % actions.length]
  return { time, source: target ? 'orders' : sources[(i * 3 + Math.floor(i / 7)) % sources.length], text }
})
const getText = (row: typeof rows[number]) => row.text
const number = (n: number) => n.toLocaleString('en-US')
const windowSize = 20

function App() {
  const viewport = useRef<HTMLDivElement>(null)
  const [start, setStart] = useState(0)
  const [rowHeight, setRowHeight] = useState(26)

  function scrollToIndex(index: number) {
    const node = viewport.current
    if (!node) return
    const next = Math.max(0, index - Math.floor(windowSize / 2))
    node.scrollTop = next * rowHeight
    node.scrollLeft = 0
    setStart(next)
  }
  const search = useWindowFind({ items: rows, getText, scrollToIndex, defaultQuery: sample })
  const hit = search.matches[search.activeIndex]
  useLayoutEffect(() => {
    const node = viewport.current!
    const onResize = () => {
      const h = Math.max(21, Math.min(31, Math.floor((window.innerHeight - 278) / windowSize)))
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
  const tickRows = [...new Set(search.matches.map(m => Math.floor(m.index / 100)))]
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
            <button type="button" onClick={() => {
              search.setOpen(true)
              search.setQuery(sample)
              if (search.query === sample && search.activeIndex === 0) scrollToIndex(36)
            }}>Find {sample}</button>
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
            <button onClick={() => scrollToIndex(rows.length - 10)} aria-label="Last rows" title="Last rows"><ArrowDownToLine size={16}/></button>
          </div>
        </div>
        <div className="body">
          <div className="viewport" tabIndex={0} role="region" aria-label="Scrollable log"
            ref={viewport} style={{ height: windowSize * rowHeight }}
            onScroll={e => setStart(Math.min(rows.length - 10, Math.floor(e.currentTarget.scrollTop / rowHeight)))}>
            <div className="space" style={{ height: (rows.length + 10) * rowHeight }}>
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
          <div className="map" aria-hidden="true">
            {tickRows.map(bin => <i key={bin} style={{top: (bin / 5) + '%'}} />)}
            <b style={{top: Math.min(99, start / rows.length * 100) + '%'}} />
          </div>
        </div>
        <footer>
          <span>{hit ? 'Match at line ' + number(hit.index + 1) : 'Search message text'}</span>
          <span>Case insensitive · Literal</span>
        </footer>
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App/>)
