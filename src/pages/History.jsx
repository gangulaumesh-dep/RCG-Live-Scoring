import { useState } from 'react'
import defaultSeasons from '../data/seasonHistory'
import { getTeams, readStorage } from '../utils/storage'

function History() {
  const [championFilter, setChampionFilter] = useState('')
  const [sortOrder, setSortOrder] = useState('asc')

  const teams = getTeams()
  const savedSeasons = readStorage('seasonHistory', [])
  const allSeasons = [...defaultSeasons, ...savedSeasons]

  const filtered = allSeasons
    .filter((s) => championFilter === '' || s.champion === championFilter)
    .slice()

  if (sortOrder === 'desc') {
    filtered.reverse()
  }

  return (
    <div className="history-page">
      <h1>🏆 RCG History</h1>

      <div className="rcg-filter-bar centered">
        <select
          value={championFilter}
          onChange={(e) => setChampionFilter(e.target.value)}
        >
          <option value="">All Champions</option>
          {teams.map((t) => (
            <option key={t.id} value={t.shortName}>
              Champion: {t.shortName}
            </option>
          ))}
        </select>

        <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
          <option value="asc">Sort: Season 1 → Latest</option>
          <option value="desc">Sort: Latest → Season 1</option>
        </select>
      </div>

      <div className="dashboard-grid">
        {filtered.map((s) => (
          <div key={s.season} className="season-card">
            <h2>🏆 Season {s.season}</h2>

            <p>
              <strong>Champion:</strong> {s.champion}
            </p>

            <p>
              <strong>Runner-Up:</strong> {s.runnerUp}
            </p>

            <p>
              <strong>Winning Captain:</strong> {s.captain || '-'}
            </p>

            <p>
              🏏 <strong>Orange Cap:</strong> {s.orangeCap}
              {s.orangeCapRuns ? ` (${s.orangeCapRuns})` : ''}
            </p>

            <p>
              🎯 <strong>Purple Cap:</strong> {s.purpleCap}
              {s.purpleCapWickets ? ` (${s.purpleCapWickets})` : ''}
            </p>

            <p>
              ⭐ <strong>POTM:</strong> {s.potm}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default History
