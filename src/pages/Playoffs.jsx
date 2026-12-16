import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { simulateGrandFinal4Innings, simulateLeagueMatch } from '../utils/matchSimulator'
import { computePointsTable, getTeams, readStorage, writeStorage } from '../utils/storage'
import { saveOrReplaceSimulatedMatch } from '../utils/updatePlayerStats'

function PlayoffMatchCard({
  title,
  teamA,
  teamB,
  winner,
  simResult,
  onSelectWinner,
  onSimulate,
  onPlayLive,
}) {
  return (
    <div className="record-card">
      <div className="rcg-card-top">
        <h2>{title}</h2>
        {winner && <span className="rcg-live-pill">Winner: {winner}</span>}
      </div>

      <p>
        <strong>{teamA}</strong> vs <strong>{teamB}</strong>{' '}
        <span className="mode-chip">20 Overs</span>
      </p>

      {simResult && (
        <p className="rcg-meta-text">
          🎲 {simResult.team1}: {simResult.score1} vs {simResult.team2}: {simResult.score2} ·{' '}
          <strong>{simResult.result}</strong> · ⭐ {simResult.manOfTheMatch}
        </p>
      )}

      <div className="rcg-filter-bar">
        <select value={winner} onChange={(e) => onSelectWinner(e.target.value)}>
          <option value="">Select Winner</option>
          {teamA && <option value={teamA}>{teamA}</option>}
          {teamB && <option value={teamB}>{teamB}</option>}
        </select>

        <button
          type="button"
          onClick={onSimulate}
          disabled={!teamA || !teamB}
        >
          🎲 Sim 20 Ov ({title.split(' ')[0]})
        </button>

        <button
          type="button"
          onClick={onPlayLive}
          disabled={!teamA || !teamB}
        >
          🎮 Play 20 Ov Live
        </button>
      </div>
    </div>
  )
}

function Playoffs() {
  const navigate = useNavigate()
  const sortedTeams = computePointsTable(getTeams(), readStorage('matches', []))
  const top6 = sortedTeams.slice(0, 6)

  const [leagueCompleted, setLeagueCompleted] = useState(
    () => readStorage('leagueCompleted', false) === true
  )
  const [recordSimulatedStats, setRecordSimulatedStats] = useState(true)
  const [saved] = useState(() => readStorage('playoffs', {}))

  const [winnerE1, setWinnerE1] = useState(saved.winnerE1 || '')
  const [winnerE2, setWinnerE2] = useState(saved.winnerE2 || '')
  const [winnerQ1, setWinnerQ1] = useState(saved.winnerQ1 || '')
  const [winnerE3, setWinnerE3] = useState(saved.winnerE3 || '')
  const [winnerQ2, setWinnerQ2] = useState(saved.winnerQ2 || '')
  const [champion, setChampion] = useState(saved.champion || '')
  const [simLogs, setSimLogs] = useState(() => saved.simLogs || {})

  const team5 = top6[4]?.shortName || ''
  const team6 = top6[5]?.shortName || ''
  const team4 = top6[3]?.shortName || ''
  const team3 = top6[2]?.shortName || ''
  const team1 = top6[0]?.shortName || ''
  const team2 = top6[1]?.shortName || ''

  const loserQ1 = winnerQ1
    ? winnerQ1 === team1
      ? team2
      : team1
    : ''

  const runnerUp = champion
    ? champion === winnerQ1
      ? winnerQ2
      : winnerQ1
    : ''

  useEffect(() => {
    writeStorage('playoffs', {
      winnerE1,
      winnerE2,
      winnerQ1,
      winnerE3,
      winnerQ2,
      champion,
      simLogs,
    })

    if (champion) {
      writeStorage('seasonResult', {
        champion,
        runnerUp,
      })
    }
  }, [winnerE1, winnerE2, winnerQ1, winnerE3, winnerQ2, champion, runnerUp, simLogs])

  const persistSimulatedMatch = (matchObj, prevId = null) => {
    if (!recordSimulatedStats) return
    saveOrReplaceSimulatedMatch(matchObj, prevId)
  }

  const handleE1Change = (value) => {
    setWinnerE1(value)
    setWinnerE3('')
    setWinnerQ2('')
    setChampion('')
  }

  const handleE2Change = (value) => {
    setWinnerE2(value)
    setWinnerE3('')
    setWinnerQ2('')
    setChampion('')
  }

  const handleQ1Change = (value) => {
    setWinnerQ1(value)
    setWinnerQ2('')
    setChampion('')
  }

  const handleE3Change = (value) => {
    setWinnerE3(value)
    setWinnerQ2('')
    setChampion('')
  }

  const handleQ2Change = (value) => {
    setWinnerQ2(value)
    setChampion('')
  }

  const runSim = (key, tA, tB, onWin) => {
    if (!tA || !tB) return
    const prevId = simLogs[key]?.id || null
    const sim = {
      ...simulateLeagueMatch(tA, tB, 20),
      isPlayoff: true,
      playoffRound: key,
      simSlotKey: `playoff_${key}`,
    }
    persistSimulatedMatch(sim, prevId)
    setSimLogs((prev) => ({ ...prev, [key]: sim }))
    onWin(sim.winner)
  }

  const openLivePlayoff = (key, tA, tB, isGrandFinal = false) => {
    if (!tA || !tB) return
    writeStorage('playoffMatchSetup', {
      team1: tA,
      team2: tB,
      overs: 20,
      isPlayoff: true,
      playoffRound: key,
      isGrandFinal,
      simSlotKey: `playoff_${key}`,
    })
    navigate('/add-match')
  }

  const runGrandFinalSim = () => {
    if (!winnerQ1 || !winnerQ2) return
    const prevId = simLogs.Final?.id || null
    const sim = {
      ...simulateGrandFinal4Innings(winnerQ1, winnerQ2),
      isPlayoff: true,
      playoffRound: 'Final',
      simSlotKey: 'playoff_Final',
    }
    persistSimulatedMatch(sim, prevId)
    setSimLogs((prev) => ({ ...prev, Final: sim }))
    setChampion(sim.winner)
  }

  const openGrandFinalEntry = () => {
    writeStorage('finalSetup', {
      team1: winnerQ1,
      team2: winnerQ2,
      isGrandFinal: true,
    })
    localStorage.removeItem('playoffMatchSetup')
    navigate('/add-match')
  }

  if (!leagueCompleted) {
    return (
      <div className="playoffs-page">
        <h1>🏆 Playoffs (20-Over Format)</h1>

        <div className="record-card">
          <span className="rcg-live-pill">LEAGUE STAGE IN PROGRESS</span>
          <h2>🔒 Playoffs Unlock After League Stage Completion</h2>
          <p className="page-subtitle">
            League stage is 5 Overs. Once completed, all Playoffs (E1, E2, Q1, E3, Q2) run in 20-Over format, followed by the 4-Innings Grand Final.
          </p>

          <h3>Current Top 6 Preview</h3>
          {top6.map((team, index) => (
            <p key={team.id}>
              Rank {index + 1} - <strong>{team.shortName}</strong> ({team.points} Pts · NRR{' '}
              {Number(team.nrr) >= 0 ? `+${team.nrr}` : team.nrr})
            </p>
          ))}

          <div className="archive-actions">
            <button
              type="button"
              onClick={() => {
                writeStorage('leagueCompleted', true)
                setLeagueCompleted(true)
              }}
            >
              🏁 League Completed · Open 20-Ov Playoffs
            </button>

            <button type="button" onClick={() => navigate('/pointstable')}>
              📊 View Points Table
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="playoffs-page">
      <h1>🏆 Playoffs Bracket (20-Over Format)</h1>

      <div className="rcg-filter-bar centered">
        <label className="not-out-label">
          <input
            type="checkbox"
            checked={recordSimulatedStats}
            onChange={(e) => setRecordSimulatedStats(e.target.checked)}
          />
          Save simulated playoff matches to Archive &amp; Player Stats
        </label>

        <button
          type="button"
          onClick={() => {
            writeStorage('leagueCompleted', false)
            setLeagueCompleted(false)
          }}
        >
          ↩️ Reopen League Stage
        </button>
      </div>

      <div className="record-card">
        <h2>Qualified Top 6 Teams</h2>
        <div className="dashboard-grid">
          {top6.map((team, index) => (
            <div key={team.id} className="stat-cell">
              <span>Rank #{index + 1}</span>
              <strong>
                {team.shortName} ({team.points} Pts)
              </strong>
            </div>
          ))}
        </div>
      </div>

      <div className="dashboard-grid">
        <PlayoffMatchCard
          title="E1 (5th vs 6th)"
          teamA={team5}
          teamB={team6}
          winner={winnerE1}
          simResult={simLogs.E1}
          onSelectWinner={handleE1Change}
          onSimulate={() => runSim('E1', team5, team6, handleE1Change)}
          onPlayLive={() => openLivePlayoff('E1', team5, team6, false)}
        />

        <PlayoffMatchCard
          title="E2 (4th vs 3rd)"
          teamA={team4}
          teamB={team3}
          winner={winnerE2}
          simResult={simLogs.E2}
          onSelectWinner={handleE2Change}
          onSimulate={() => runSim('E2', team4, team3, handleE2Change)}
          onPlayLive={() => openLivePlayoff('E2', team4, team3, false)}
        />

        <PlayoffMatchCard
          title="Q1 (1st vs 2nd)"
          teamA={team1}
          teamB={team2}
          winner={winnerQ1}
          simResult={simLogs.Q1}
          onSelectWinner={handleQ1Change}
          onSimulate={() => runSim('Q1', team1, team2, handleQ1Change)}
          onPlayLive={() => openLivePlayoff('Q1', team1, team2, false)}
        />
      </div>

      {winnerE1 && winnerE2 && (
        <div className="dashboard-grid">
          <PlayoffMatchCard
            title="E3 (E1 Winner vs E2 Winner)"
            teamA={winnerE1}
            teamB={winnerE2}
            winner={winnerE3}
            simResult={simLogs.E3}
            onSelectWinner={handleE3Change}
            onSimulate={() => runSim('E3', winnerE1, winnerE2, handleE3Change)}
            onPlayLive={() => openLivePlayoff('E3', winnerE1, winnerE2, false)}
          />
        </div>
      )}

      {winnerQ1 && winnerE3 && (
        <div className="dashboard-grid">
          <PlayoffMatchCard
            title="Q2 (Q1 Loser vs E3 Winner)"
            teamA={loserQ1}
            teamB={winnerE3}
            winner={winnerQ2}
            simResult={simLogs.Q2}
            onSelectWinner={handleQ2Change}
            onSimulate={() => runSim('Q2', loserQ1, winnerE3, handleQ2Change)}
            onPlayLive={() => openLivePlayoff('Q2', loserQ1, winnerE3, false)}
          />
        </div>
      )}

      {winnerQ1 && winnerQ2 && (
        <div className="record-card" style={{ marginTop: 18 }}>
          <span className="rcg-live-pill">🏆 GRAND FINAL · 4 INNINGS (2 × 20 OV PER TEAM)</span>
          <h2>
            Grand Final: {winnerQ1} (Q1 Winner) vs {winnerQ2} (Q2 Winner)
          </h2>
          <p className="page-subtitle">
            Each team plays 2 innings (4 total innings). Playing 11 can change between Innings 1 &amp; Innings 2.
          </p>

          {simLogs.Final && (
            <div className="record-card">
              <p>
                <strong>1st Innings:</strong> {simLogs.Final.battingTeam} {simLogs.Final.inn1Score} ·{' '}
                <strong>2nd Innings:</strong> {simLogs.Final.battingTeam2} {simLogs.Final.inn2Score}
              </p>
              <p>
                <strong>3rd Innings:</strong> {simLogs.Final.battingTeam3} {simLogs.Final.inn3Score} ·{' '}
                <strong>4th Innings:</strong> {simLogs.Final.battingTeam4} {simLogs.Final.inn4Score}
              </p>
              <p className="rcg-result-text">
                {simLogs.Final.result} · ⭐ POTM: {simLogs.Final.manOfTheMatch}
              </p>
            </div>
          )}

          <div className="rcg-filter-bar">
            <select value={champion} onChange={(e) => setChampion(e.target.value)}>
              <option value="">Select Grand Final Champion</option>
              <option value={winnerQ1}>{winnerQ1}</option>
              <option value={winnerQ2}>{winnerQ2}</option>
            </select>

            <button type="button" onClick={runGrandFinalSim}>
              🎲 Simulate 4-Innings Grand Final
            </button>

            <button
              type="button"
              onClick={() => openLivePlayoff('Final', winnerQ1, winnerQ2, true)}
            >
              🎮 Play 4-Inn Final Live
            </button>

            <button type="button" onClick={openGrandFinalEntry}>
              📝 Enter / Scan 4-Innings Final Scorecard
            </button>
          </div>
        </div>
      )}

      {champion && (
        <div className="record-card" style={{ marginTop: 18 }}>
          <h1>🏆 Champion: {champion}</h1>
          <h2>🥈 Runner-Up: {runnerUp}</h2>
        </div>
      )}
    </div>
  )
}

export default Playoffs
