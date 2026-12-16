import { useState } from 'react'
import { DEFAULT_SEASON, getPlayers, getTeams, readStorage, writeStorage } from '../utils/storage'
import {
  applySeasonEndBonusRuns,
  calculateSeasonBonusPreview,
  MAX_SEASON_RUNS,
  MAX_SEASON_WICKETS,
  MIN_ELIGIBLE_MATCHES,
  resetSeasonEndBonusRuns,
} from '../utils/seasonBonus'
import { calculateSeasonPOTM, getSeasonPlayerStats } from '../utils/updatePlayerStats'
import SquadManagement from './SquadManagement'

function SeasonManagement() {
  const [season, setSeason] = useState(
    () => Number(localStorage.getItem('currentSeason')) || DEFAULT_SEASON
  )
  const [manualPotm, setManualPotm] = useState('')
  const [scaleMultiplier, setScaleMultiplier] = useState(1.0)
  const [bonusTeamFilter, setBonusTeamFilter] = useState('')
  const [autoApplyBonus, setAutoApplyBonus] = useState(true)
  const [, setRefreshTick] = useState(0)

  const teams = getTeams()
  const seasonResult = readStorage('seasonResult', {})
  const [championOverride, setChampionOverride] = useState('')
  const [runnerUpOverride, setRunnerUpOverride] = useState('')

  const effectiveChampion = championOverride || seasonResult.champion || ''
  const effectiveRunnerUp = runnerUpOverride || seasonResult.runnerUp || ''

  const stats = getSeasonPlayerStats()
  const matches = readStorage('matches', [])
  const bonusHistory = readStorage('seasonBonusHistory', {})
  const bonusAlreadyApplied = Boolean(bonusHistory[String(season)])

  const bonusPreview = calculateSeasonBonusPreview(scaleMultiplier)
  const filteredPreview = bonusPreview.filter(
    (row) => bonusTeamFilter === '' || row.team === bonusTeamFilter
  )

  const seasonPlayers = Object.entries(stats).map(([name, data]) => ({
    name,
    ...data,
  }))

  const autoPotm = calculateSeasonPOTM(stats, matches)
  const effectivePotm = manualPotm || autoPotm

  const potmOptions =
    seasonPlayers.length > 0
      ? seasonPlayers
      : getPlayers().map((p) => ({ name: p.name }))

  const championTeam = teams.find((t) => t.shortName === effectiveChampion)
  const championCaptain = championTeam?.captain || '-'

  const orangeCap = [...seasonPlayers].sort(
    (a, b) => (b.runs || 0) - (a.runs || 0)
  )[0]

  const purpleCap = [...seasonPlayers].sort(
    (a, b) => (b.wickets || 0) - (a.wickets || 0)
  )[0]

  const handleApplyBonus = () => {
    const res = applySeasonEndBonusRuns(season, scaleMultiplier)
    if (res.alreadyApplied) {
      alert(`Season ${season} bonus runs & wickets have already been applied.`)
      return
    }
    if (res.empty) {
      alert('No players have played matches in the current season yet.')
      return
    }
    setRefreshTick((t) => t + 1)
    alert(`Applied season-end bonus runs & wickets to ${res.rows.length} active players!`)
  }

  const handleResetBonus = () => {
    if (resetSeasonEndBonusRuns(season)) {
      setRefreshTick((t) => t + 1)
      alert(`Season ${season} bonus runs & wickets reset!`)
    }
  }

  const endSeason = () => {
    if (!effectiveChampion) {
      alert('Select a Champion (or complete the Playoffs Final) first.')
      return
    }

    const history = readStorage('seasonHistory', [])
    const alreadyExists = history.some((s) => s.season === season)

    if (alreadyExists) {
      alert(`Season ${season} already saved`)
      return
    }

    if (autoApplyBonus && !bonusAlreadyApplied) {
      applySeasonEndBonusRuns(season, scaleMultiplier)
    }

    const latestStats = getSeasonPlayerStats()
    const latestPlayers = Object.entries(latestStats).map(([name, data]) => ({
      name,
      ...data,
    }))
    const finalOrange = [...latestPlayers].sort(
      (a, b) => (b.runs || 0) - (a.runs || 0)
    )[0]
    const finalPurple = [...latestPlayers].sort(
      (a, b) => (b.wickets || 0) - (a.wickets || 0)
    )[0]
    const finalPotm = manualPotm || calculateSeasonPOTM(latestStats, matches) || '-'

    history.push({
      season,
      champion: effectiveChampion,
      runnerUp: effectiveRunnerUp || '-',
      captain: championCaptain,
      orangeCap: finalOrange?.name || '-',
      orangeCapRuns: finalOrange?.runs || 0,
      purpleCap: finalPurple?.name || '-',
      purpleCapWickets: finalPurple?.wickets || 0,
      potm: finalPotm,
    })

    writeStorage('seasonHistory', history)
    setRefreshTick((t) => t + 1)
    alert(`Season ${season} saved to History!`)
  }

  const startSeason = () => {
    localStorage.removeItem('matches')
    localStorage.removeItem('seasonResult')
    localStorage.removeItem('seasonPlayerStats')
    localStorage.removeItem('pointsTable')
    localStorage.removeItem('playoffs')
    localStorage.removeItem('leagueCompleted')
    localStorage.removeItem('finalSetup')

    const nextSeason = season + 1
    localStorage.setItem('currentSeason', String(nextSeason))
    setSeason(nextSeason)
    setManualPotm('')
    setChampionOverride('')
    setRunnerUpOverride('')

    alert(`Season ${nextSeason} Started!`)
  }

  return (
    <div className="season-page">
      <h1>⚙️ Season &amp; Bonus Management</h1>

      <div className="season-grid">
        <div className="season-card">
          <h2>🏁 End Season {season}</h2>

          <p>
            Save Champion, Runner-Up, Orange Cap, Purple Cap and auto-calculated Player of the Season to History.
          </p>

          <label>Champion</label>
          <select
            value={effectiveChampion}
            onChange={(e) => setChampionOverride(e.target.value)}
          >
            <option value="">Select Champion (or Playoff Final)</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <label>Runner-Up</label>
          <select
            value={effectiveRunnerUp}
            onChange={(e) => setRunnerUpOverride(e.target.value)}
          >
            <option value="">Select Runner-Up</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <p>👑 Winning Captain: {championCaptain}</p>
          <p>
            🏏 Orange Cap: {orangeCap?.name || '-'} ({orangeCap?.runs || 0})
          </p>
          <p>
            🎯 Purple Cap: {purpleCap?.name || '-'} ({purpleCap?.wickets || 0})
          </p>

          <label>
            ⭐ Player of the Season {autoPotm ? `(Auto: ${autoPotm})` : ''}
          </label>
          <select value={effectivePotm} onChange={(e) => setManualPotm(e.target.value)}>
            <option value="">Select POTM (Player of Season)</option>
            {potmOptions.map((player) => (
              <option key={player.name} value={player.name}>
                {player.name}
              </option>
            ))}
          </select>

          <label className="not-out-label">
            <input
              type="checkbox"
              checked={autoApplyBonus}
              onChange={(e) => setAutoApplyBonus(e.target.checked)}
            />
            Auto-apply 5-Over Season-End Bonus Runs &amp; Wickets
          </label>

          <button onClick={endSeason} disabled={!effectivePotm || !effectiveChampion}>
            🏁 End Season {season}
          </button>
        </div>

        <div className="season-card">
          <h2>🔄 Start New Season</h2>
          <p>
            Reset Matches, Current Season Records, Points Table, League Gate, and Playoffs for Season{' '}
            {season + 1}. (Overall Career stats from Season 1 stay saved!)
          </p>
          <button onClick={startSeason}>🔄 Start Season {season + 1}</button>
        </div>
      </div>

      <hr />

      <div className="record-card">
        <h2>⚡ 5-Over League Season-End Bonus (Runs &amp; Wickets)</h2>
        <p className="page-subtitle">
          <strong>Eligibility:</strong> Minimum <strong>{MIN_ELIGIBLE_MATCHES} innings batted</strong> for Bonus Runs · Minimum{' '}
          <strong>{MIN_ELIGIBLE_MATCHES} innings bowled</strong> for Bonus Wickets (1 over/match in 5-over league).
          <br />
          <strong>Season Caps:</strong> League + Bonus capped at <strong>Max {MAX_SEASON_RUNS} Runs</strong> &amp;{' '}
          <strong>Max {MAX_SEASON_WICKETS} Wickets</strong> per season.
        </p>

        <div className="rcg-filter-bar centered">
          <select
            value={scaleMultiplier}
            onChange={(e) => setScaleMultiplier(Number(e.target.value))}
            disabled={bonusAlreadyApplied}
          >
            <option value={0.75}>Scale: Light (0.75x)</option>
            <option value={1.0}>Scale: Standard 5-Over → T20 (1.0x)</option>
            <option value={1.25}>Scale: High Scoring (1.25x)</option>
          </select>

          <select
            value={bonusTeamFilter}
            onChange={(e) => setBonusTeamFilter(e.target.value)}
          >
            <option value="">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <button
            onClick={handleApplyBonus}
            disabled={bonusAlreadyApplied || bonusPreview.length === 0}
          >
            {bonusAlreadyApplied
              ? `✅ Bonus Applied for Season ${season}`
              : `⚡ Apply Bonus Runs & Wickets for Season ${season}`}
          </button>

          {bonusAlreadyApplied && (
            <button type="button" onClick={handleResetBonus}>
              ↩️ Undo / Reset Season {season} Bonus
            </button>
          )}
        </div>

        {filteredPreview.length === 0 ? (
          <p>Play at least one match in Season {season} to preview season-end bonus runs &amp; wickets.</p>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Player</th>
                  <th>Team</th>
                  <th>Role</th>
                  <th>Bat M</th>
                  <th>5-Ov Runs</th>
                  <th>Bonus Runs</th>
                  <th>Final Runs</th>
                  <th>Bowl M</th>
                  <th>5-Ov Wkts</th>
                  <th>Bonus Wkts</th>
                  <th>Final Wkts</th>
                </tr>
              </thead>
              <tbody>
                {filteredPreview.map((row) => (
                  <tr key={row.name}>
                    <td>#{row.rank}</td>
                    <td>{row.name}</td>
                    <td>{row.team}</td>
                    <td>
                      <span className={`role-badge ${row.role}`}>{row.role}</span>
                    </td>
                    <td>{row.battingMatches}</td>
                    <td>{row.currentRuns}</td>
                    <td className={row.batEligible ? 'pos-nrr' : 'muted-team'}>
                      {row.batEligible ? `+${row.bonusRuns}` : `0 (<${MIN_ELIGIBLE_MATCHES}m)`}
                    </td>
                    <td>
                      <strong>{bonusAlreadyApplied ? row.currentRuns : row.projectedRuns}</strong>
                    </td>
                    <td>{row.bowlingMatches}</td>
                    <td>{row.currentWickets}</td>
                    <td className={row.bowlEligible ? 'pos-nrr' : 'muted-team'}>
                      {row.bowlEligible ? `+${row.bonusWickets}` : `0 (<${MIN_ELIGIBLE_MATCHES}m)`}
                    </td>
                    <td>
                      <strong>{bonusAlreadyApplied ? row.currentWickets : row.projectedWickets}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <hr />

      <SquadManagement />
    </div>
  )
}

export default SeasonManagement
