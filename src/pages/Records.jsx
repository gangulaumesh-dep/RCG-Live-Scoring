import { useState } from 'react'
import { getPlayers, getTeams, readStorage } from '../utils/storage'
import { getOverallPlayerStats, getSeasonPlayerStats } from '../utils/updatePlayerStats'

function sortByBestBowling(list) {
  return [...list].sort((a, b) => {
    const wDiff = (b.bestWickets || 0) - (a.bestWickets || 0)
    if (wDiff !== 0) return wDiff
    return (a.bestRuns ?? 999) - (b.bestRuns ?? 999)
  })
}

function Records() {
  const [scope, setScope] = useState('all')
  const [teamFilter, setTeamFilter] = useState('')

  const matches = readStorage('allTimeMatches', [])
  const stats = getOverallPlayerStats()
  const seasonStats = getSeasonPlayerStats()
  const playersData = getPlayers()
  const teams = getTeams()

  const getTeam = (name) => {
    if (!name) return '-'
    return playersData.find((p) => p.name === name)?.team || '-'
  }

  const filterByTeam = (list) =>
    teamFilter === '' ? list : list.filter((p) => getTeam(p.name) === teamFilter)

  const players = filterByTeam(
    Object.entries(stats).map(([name, data]) => ({
      name,
      ...data,
    }))
  )

  const seasonPlayers = filterByTeam(
    Object.entries(seasonStats).map(([name, data]) => ({
      name,
      ...data,
    }))
  )

  // Current Season Records
  const orangeCap = [...seasonPlayers].sort(
    (a, b) => (b.runs || 0) - (a.runs || 0)
  )[0]
  const purpleCap = [...seasonPlayers].sort(
    (a, b) => (b.wickets || 0) - (a.wickets || 0)
  )[0]
  const seasonHighestScore = [...seasonPlayers].sort(
    (a, b) => (b.highestScore || 0) - (a.highestScore || 0)
  )[0]
  const seasonBestBowling = sortByBestBowling(seasonPlayers)[0]
  const seasonMostFifties = [...seasonPlayers].sort(
    (a, b) => (b.fifties || 0) - (a.fifties || 0)
  )[0]
  const seasonMostHundreds = [...seasonPlayers].sort(
    (a, b) => (b.hundreds || 0) - (a.hundreds || 0)
  )[0]

  // All-Time Records
  const highestScore = [...players].sort(
    (a, b) => (b.highestScore || 0) - (a.highestScore || 0)
  )[0]
  const mostRuns = [...players].sort(
    (a, b) => (b.runs || 0) - (a.runs || 0)
  )[0]
  const mostWickets = [...players].sort(
    (a, b) => (b.wickets || 0) - (a.wickets || 0)
  )[0]
  const mostFifties = [...players].sort(
    (a, b) => (b.fifties || 0) - (a.fifties || 0)
  )[0]
  const mostHundreds = [...players].sort(
    (a, b) => (b.hundreds || 0) - (a.hundreds || 0)
  )[0]
  const bestBowling = sortByBestBowling(players)[0]
  const most3W = [...players].sort(
    (a, b) => (b.threeWickets || 0) - (a.threeWickets || 0)
  )[0]
  const most5W = [...players].sort(
    (a, b) => (b.fiveWickets || 0) - (a.fiveWickets || 0)
  )[0]

  let highestTeamScore = 0
  matches.forEach((match) => {
    const score1 = Number.parseInt(match.score1, 10) || 0
    const score2 = Number.parseInt(match.score2, 10) || 0
    highestTeamScore = Math.max(highestTeamScore, score1, score2)
  })

  return (
    <div className="records-page">
      <h1>🏆 Records Center</h1>

      <div className="rcg-filter-bar centered">
        <select value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">View: Season + All-Time</option>
          <option value="season">View: Current Season Only</option>
          <option value="alltime">View: All-Time (From S1) Only</option>
        </select>

        <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
          <option value="">All Teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.shortName}>
              {t.shortName} - {t.name}
            </option>
          ))}
        </select>
      </div>

      {(scope === 'all' || scope === 'season') && (
        <>
          <h2>🟠 Current Season Records</h2>
          <div className="dashboard-grid">
            <div className="record-card">
              <h3>🟠 Orange Cap</h3>
              <p>
                {orangeCap?.name || '-'} ({getTeam(orangeCap?.name)})
              </p>
              <p className="hero-metric">{orangeCap?.runs || 0} Runs</p>
            </div>

            <div className="record-card">
              <h3>🟣 Purple Cap</h3>
              <p>
                {purpleCap?.name || '-'} ({getTeam(purpleCap?.name)})
              </p>
              <p className="hero-metric">{purpleCap?.wickets || 0} Wickets</p>
            </div>

            <div className="record-card">
              <h3>💯 Highest Score</h3>
              <p>
                {seasonHighestScore?.name || '-'} ({getTeam(seasonHighestScore?.name)})
              </p>
              <p className="hero-metric">
                {seasonHighestScore?.highestScoreDisplay || seasonHighestScore?.highestScore || 0}
              </p>
            </div>

            <div className="record-card">
              <h3>🎯 Best Bowling</h3>
              <p>
                {seasonBestBowling?.name || '-'} ({getTeam(seasonBestBowling?.name)})
              </p>
              <p className="hero-metric">{seasonBestBowling?.bestFigures || '0/0'}</p>
            </div>

            <div className="record-card">
              <h3>🏏 Most 50s (Season)</h3>
              <p>
                {seasonMostFifties?.name || '-'} ({getTeam(seasonMostFifties?.name)})
              </p>
              <p className="hero-metric">{seasonMostFifties?.fifties || 0}</p>
            </div>

            <div className="record-card">
              <h3>💯 Most 100s (Season)</h3>
              <p>
                {seasonMostHundreds?.name || '-'} ({getTeam(seasonMostHundreds?.name)})
              </p>
              <p className="hero-metric">{seasonMostHundreds?.hundreds || 0}</p>
            </div>
          </div>
          <hr />
        </>
      )}

      {(scope === 'all' || scope === 'alltime') && (
        <>
          <h2>🌍 All-Time Records (From Season 1)</h2>
          <div className="dashboard-grid">
            <div className="record-card">
              <h3>🏏 Most Runs</h3>
              <p>
                {mostRuns?.name || '-'} ({getTeam(mostRuns?.name)})
              </p>
              <p className="hero-metric">{mostRuns?.runs || 0}</p>
            </div>

            <div className="record-card">
              <h3>🎯 Most Wickets</h3>
              <p>
                {mostWickets?.name || '-'} ({getTeam(mostWickets?.name)})
              </p>
              <p className="hero-metric">{mostWickets?.wickets || 0}</p>
            </div>

            <div className="record-card">
              <h3>💯 Highest Score Ever</h3>
              <p>
                {highestScore?.name || '-'} ({getTeam(highestScore?.name)})
              </p>
              <p className="hero-metric">
                {highestScore?.highestScoreDisplay || highestScore?.highestScore || 0}
              </p>
            </div>

            <div className="record-card">
              <h3>🏏 Most 50s</h3>
              <p>
                {mostFifties?.name || '-'} ({getTeam(mostFifties?.name)})
              </p>
              <p className="hero-metric">{mostFifties?.fifties || 0}</p>
            </div>

            <div className="record-card">
              <h3>💯 Most 100s</h3>
              <p>
                {mostHundreds?.name || '-'} ({getTeam(mostHundreds?.name)})
              </p>
              <p className="hero-metric">{mostHundreds?.hundreds || 0}</p>
            </div>

            <div className="record-card">
              <h3>🎯 Best Bowling Ever</h3>
              <p>
                {bestBowling?.name || '-'} ({getTeam(bestBowling?.name)})
              </p>
              <p className="hero-metric">{bestBowling?.bestFigures || '0/0'}</p>
            </div>

            <div className="record-card">
              <h3>🔥 Most 3W Hauls</h3>
              <p>
                {most3W?.name || '-'} ({getTeam(most3W?.name)})
              </p>
              <p className="hero-metric">{most3W?.threeWickets || 0}</p>
            </div>

            <div className="record-card">
              <h3>🔥 Most 5W Hauls</h3>
              <p>
                {most5W?.name || '-'} ({getTeam(most5W?.name)})
              </p>
              <p className="hero-metric">{most5W?.fiveWickets || 0}</p>
            </div>

            <div className="record-card">
              <h3>🚀 Highest Team Score</h3>
              <p className="hero-metric">{highestTeamScore}</p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default Records
