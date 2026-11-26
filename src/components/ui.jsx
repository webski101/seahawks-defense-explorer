import React, { useState, useRef, useEffect } from 'react'
import { ord, rankClass } from '../util.js'

export function Source({ children, items }) {
  return <p className="source"><span className="src-tag">Source</span> {items ? items.join(' · ') : children}</p>
}
export function RankBadge({ rank, of = 32, label }) {
  if (rank == null) return null
  return <span className={`rank ${rankClass(rank)}`} title={`${ord(rank)} of ${of} NFL defenses`}>{label ?? ord(rank)}</span>
}
export function Panel({ title, kicker, children, source, className = '', right }) {
  return (
    <section className={`panel ${className}`}>
      {(title || kicker) && <header className="panel-h">
        <div>{kicker && <div className="kicker">{kicker}</div>}{title && <h3>{title}</h3>}</div>
        {right}
      </header>}
      {children}
      {source && <Source items={Array.isArray(source) ? source : [source]} />}
    </section>
  )
}
export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(o => {
        const v = typeof o === 'object' ? o.value : o, l = typeof o === 'object' ? o.label : o
        return <button key={String(v)} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>
      })}
    </div>
  )
}
// tooltip
export function useTip() {
  const [tip, setTip] = useState(null)
  const show = (e, content) => {
    const host = e.currentTarget.closest('.tip-host') || document.body
    const b = host.getBoundingClientRect()
    setTip({ x: e.clientX - b.left, y: e.clientY - b.top, w: b.width, content })
  }
  const hide = () => setTip(null)
  const node = tip ? <div className="tip" style={{ left: Math.min(tip.x + 14, tip.w - 230), top: tip.y + 14 }}>{tip.content}</div> : null
  return { show, hide, node }
}
export function useWidth(init = 800) {
  const ref = useRef(null); const [w, setW] = useState(init)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)))
    ro.observe(ref.current); return () => ro.disconnect()
  }, [])
  return [ref, w]
}
export function Stat({ label, value, rank, sub, of }) {
  return (
    <div className="stat">
      <div className="stat-l">{label}</div>
      <div className="stat-v">{value}</div>
      <div className="stat-s"><RankBadge rank={rank} of={of} />{sub && <span>{sub}</span>}</div>
    </div>
  )
}
