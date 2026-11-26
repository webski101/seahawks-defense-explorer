import React, { useEffect, useState } from 'react'
import { useData } from './data.js'
import Overview from './views/Overview.jsx'
import Drives from './views/Drives.jsx'
import Weekly from './views/Weekly.jsx'
import Players from './views/Players.jsx'
import Explorer from './views/Explorer.jsx'
import Heatmaps from './views/Heatmaps.jsx'
import Blitz from './views/Blitz.jsx'
import Legion from './views/Legion.jsx'
import Sources from './views/Sources.jsx'

const ROUTES = [
  ['overview', 'Overview', Overview], ['drives', 'Drive Graveyard', Drives], ['weekly', 'Game Log', Weekly],
  ['players', 'Players', Players], ['plays', 'Play Explorer', Explorer], ['heatmaps', 'Heatmaps', Heatmaps],
  ['blitz', 'Pressure Lab', Blitz], ['legion', 'LOB vs 2026', Legion], ['sources', 'Sources & Method', Sources],
]
const getRoute = () => (window.location.hash.replace('#/', '') || 'overview').split('?')[0]

export default function App() {
  const { data, error } = useData()
  const [route, setRoute] = useState(getRoute())
  const [menu, setMenu] = useState(false)
  useEffect(() => { const f = () => { setRoute(getRoute()); setMenu(false); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const R = ROUTES.find(r => r[0] === route) || ROUTES[0]
  const View = R[2]
  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="#/overview" aria-label="SEA·D home">
          <span className="mark" aria-hidden>12</span>
          <span><b>SEA·D</b><small>2026 Seahawks Defense Explorer</small></span>
        </a>
        <button className="burger" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(!menu)}>☰<span className="sr">Menu</span></button>
        <nav id="nav" className={menu ? 'open' : ''} aria-label="Sections">
          {ROUTES.map(([k, l]) => <a key={k} href={`#/${k}`} className={k === R[0] ? 'on' : ''} aria-current={k === R[0] ? 'page' : undefined}>{l}</a>)}
        </nav>
      </header>
      <main id="main">
        {error && <div className="panel">Failed to load data: {error}</div>}
        {!data && !error && <div className="loading"><div className="spin" />Loading every snap…</div>}
        {data && <View data={data} />}
      </main>
      <footer className="foot">
        {data && <span>Data through <b>{data.meta.pbp_through}</b> (week {data.meta.pbp_week_max}) · built {data.meta.built_at.replace('T', ' ').replace('+00:00', ' UTC')}</span>}
        <span>Data: <a href="https://github.com/nflverse/nflverse-data" target="_blank" rel="noreferrer">nflverse</a> (nflfastR, PFR, FTN Data CC-BY-SA). Unofficial fan project — not affiliated with the NFL or the Seattle Seahawks. <a href="#/sources">Sources & methodology</a> · <a href="https://github.com/webski101/seahawks-defense-explorer" target="_blank" rel="noreferrer">Open source (MIT)</a></span>
      </footer>
    </div>
  )
}
