import { useEffect, useState } from 'react'
const FILES = ['meta', 'team', 'weekly', 'plays', 'heat', 'blitz', 'drives', 'players', 'history']
let cache = null
export function useData() {
  const [data, setData] = useState(cache)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (cache) return
    Promise.all(FILES.map(f => fetch(`./data/${f}.json`).then(r => { if (!r.ok) throw new Error(f); return r.json() })))
      .then(arr => {
        const d = Object.fromEntries(FILES.map((f, i) => [f, arr[i]]))
        const cols = d.plays.cols
        d.playRows = d.plays.rows.map(r => Object.fromEntries(cols.map((c, i) => [c, r[i]])))
        cache = d; setData(d)
      }).catch(e => setError(e.message))
  }, [])
  return { data, error }
}
