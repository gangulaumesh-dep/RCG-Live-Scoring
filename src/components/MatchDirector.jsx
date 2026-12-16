import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  autoSelectPlayingXI,
  createLiveMatchState,
  formatOvers,
  getMaxBowlerOvers,
  INTENTS,
  simulateRestOfInnings,
  simulateRestOfMatch,
  startMatchInnings,
  startNextInnings,
  stepBall,
  stepOver,
  toSavedMatchObject,
} from '../utils/liveMatchEngine'
import { getPlayers, getTeams, getTeamTheme, readStorage, writeStorage } from '../utils/storage'
import { saveOrReplaceSimulatedMatch } from '../utils/updatePlayerStats'

function PlayingXISelector({ title, teamShort, xi, onUpdateXI }) {
  const allSquad = getPlayers().filter((p) => p.team === teamShort)
  const xiIds = new Set(xi.map((p) => p.id))
  const bench = allSquad.filter((p) => !xiIds.has(p.id))
  const [swapOutId, setSwapOutId] = useState('')
  const [swapInId, setSwapInId] = useState('')

  const handleSwap = () => {
    if (!swapOutId || !swapInId) return
    const inPlayer = allSquad.find((p) => p.id === Number(swapInId))
    if (!inPlayer) return
    const updated = xi.map((p) => (p.id === Number(swapOutId) ? { ...p, ...inPlayer } : p))
    onUpdateXI(updated)
    setSwapOutId('')
    setSwapInId('')
  }

  return (
    <div className="record-card">
      <div className="entry-header">
        <h3>
          {title} ({xi.length}/11)
        </h3>
        <button type="button" onClick={() => onUpdateXI(autoSelectPlayingXI(teamShort))}>
          ✨ Auto Select Best XI
        </button>
      </div>

      <div className="rcg-filter-bar">
        <select value={swapOutId} onChange={(e) => setSwapOutId(e.target.value)}>
          <option value="">Swap Out (Playing XI)...</option>
          {xi.map((p, idx) => (
            <option key={p.id} value={p.id}>
              #{idx + 1} {p.name} ({p.role})
            </option>
          ))}
        </select>

        <select value={swapInId} onChange={(e) => setSwapInId(e.target.value)}>
          <option value="">Swap In (Bench: {bench.length})...</option>
          {bench.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.role})
            </option>
          ))}
        </select>

        <button type="button" onClick={handleSwap} disabled={!swapOutId || !swapInId}>
          🔄 Swap
        </button>
      </div>

      <div className="squad-pill-grid">
        {xi.map((p, i) => (
          <div key={p.id} className="squad-pill-item">
            <span>
              <strong>#{i + 1}</strong> {p.name}{' '}
              <span className={`role-badge ${p.role}`}>{p.role}</span>
            </span>
            {p.rating && <small style={{ color: '#fbbf24' }}>⭐{p.rating}</small>}
          </div>
        ))}
      </div>
    </div>
  )
}

function MatchDirector({ initialConfig = null, onSavedMatch = null }) {
  const navigate = useNavigate()
  const teams = getTeams()

  const [team1, setTeam1] = useState(initialConfig?.team1 || '')
  const [team2, setTeam2] = useState(initialConfig?.team2 || '')
  const [oversChoice, setOversChoice] = useState(
    initialConfig?.isGrandFinal
      ? 'final-4inn'
      : initialConfig?.overs
        ? String(initialConfig.overs)
        : '5'
  )

  const [matchState, setMatchState] = useState(() =>
    initialConfig?.team1 && initialConfig?.team2
      ? createLiveMatchState({
          team1: initialConfig.team1,
          team2: initialConfig.team2,
          oversPerInnings: initialConfig.isGrandFinal ? 20 : Number(initialConfig.overs) || 5,
          isPlayoff: Boolean(initialConfig.isPlayoff),
          playoffRound: initialConfig.playoffRound || '',
          isGrandFinal: Boolean(initialConfig.isGrandFinal),
          simSlotKey: initialConfig.simSlotKey || '',
        })
      : null
  )

  const [activeTab, setActiveTab] = useState('commentary')
  const [scorecardInnIdx, setScorecardInnIdx] = useState(0)
  const [savedMatchId, setSavedMatchId] = useState(null)

  const handleInitMatch = () => {
    if (!team1 || !team2) {
      alert('Select Team 1 and Team 2 first.')
      return
    }
    if (team1 === team2) {
      alert('Team 1 and Team 2 must be different.')
      return
    }
    const isGF = oversChoice === 'final-4inn'
    const overs = isGF ? 20 : Number(oversChoice) || 5
    setSavedMatchId(null)
    setMatchState(
      createLiveMatchState({
        team1,
        team2,
        oversPerInnings: overs,
        isPlayoff: overs === 20 && Boolean(initialConfig?.isPlayoff),
        playoffRound: initialConfig?.playoffRound || '',
        isGrandFinal: isGF,
        simSlotKey: initialConfig?.simSlotKey || '',
      })
    )
  }

  const handleTossFlip = (call) => {
    if (!matchState) return
    const won = Math.random() < 0.5
    const winner = won ? matchState.team1 : matchState.team2
    setMatchState({
      ...matchState,
      tossCall: call,
      tossWinner: winner,
      electedTo: '',
    })
  }

  const handleSaveCompletedMatch = () => {
    if (!matchState || matchState.phase !== 'completed') return
    const matchObj = toSavedMatchObject(matchState)
    saveOrReplaceSimulatedMatch(matchObj, savedMatchId)
    setSavedMatchId(matchObj.id)

    if (matchObj.isPlayoff && matchObj.playoffRound) {
      const playoffs = readStorage('playoffs', {})
      const simLogs = { ...(playoffs.simLogs || {}), [matchObj.playoffRound]: matchObj }
      const nextPlayoffs = { ...playoffs, simLogs }

      if (matchObj.playoffRound === 'E1') nextPlayoffs.winnerE1 = matchObj.winner
      if (matchObj.playoffRound === 'E2') nextPlayoffs.winnerE2 = matchObj.winner
      if (matchObj.playoffRound === 'Q1') nextPlayoffs.winnerQ1 = matchObj.winner
      if (matchObj.playoffRound === 'E3') nextPlayoffs.winnerE3 = matchObj.winner
      if (matchObj.playoffRound === 'Q2') nextPlayoffs.winnerQ2 = matchObj.winner
      if (matchObj.playoffRound === 'Final') {
        nextPlayoffs.champion = matchObj.winner
        const runnerUp = matchObj.winner === matchObj.team1 ? matchObj.team2 : matchObj.team1
        writeStorage('seasonResult', { champion: matchObj.winner, runnerUp })
      }
      writeStorage('playoffs', nextPlayoffs)
      localStorage.removeItem('playoffMatchSetup')
      localStorage.removeItem('finalSetup')
    }

    alert(`Match Saved: ${matchObj.result} (POTM: ${matchObj.manOfTheMatch})`)
    if (onSavedMatch) onSavedMatch(matchObj)
  }

  // Setup screen if no active match yet
  if (!matchState) {
    return (
      <div className="record-card">
        <h2>🎮 Interactive Match Director Setup</h2>
        <p className="page-subtitle">
          Play ball-by-ball, over-by-over, set batter Intent (Defensive / Balanced / Aggressive / Attack), pick Playing XI &amp; Bowlers, or simulate anytime!
        </p>

        <div className="rcg-filter-bar centered">
          <select value={team1} onChange={(e) => setTeam1(e.target.value)}>
            <option value="">Select Team 1</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <select value={team2} onChange={(e) => setTeam2(e.target.value)}>
            <option value="">Select Team 2</option>
            {teams.map((t) => (
              <option key={t.id} value={t.shortName}>
                {t.shortName} - {t.name}
              </option>
            ))}
          </select>

          <select value={oversChoice} onChange={(e) => setOversChoice(e.target.value)}>
            <option value="5">5 Overs (RCG League)</option>
            <option value="20">20 Overs (Playoff / T20)</option>
            <option value="10">10 Overs (T10)</option>
            <option value="final-4inn">Grand Final (4 Innings × 20 Ov)</option>
          </select>

          <button
            type="button"
            onClick={handleInitMatch}
            disabled={!team1 || !team2 || team1 === team2}
          >
            🏏 Start Match Director
          </button>
        </div>
      </div>
    )
  }

  const currentInn = matchState.innings[matchState.currentInningsIndex]
  const t1Theme = getTeamTheme(matchState.team1)
  const t2Theme = getTeamTheme(matchState.team2)

  return (
    <div>
      {/* Top Match Header */}
      <div className="record-card" style={{ marginBottom: 14 }}>
        <div className="entry-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              className="team-pill"
              style={{ borderColor: t1Theme.primary, color: t1Theme.primary, background: t1Theme.soft }}
            >
              {matchState.team1}
            </span>
            <strong>vs</strong>
            <span
              className="team-pill"
              style={{ borderColor: t2Theme.primary, color: t2Theme.primary, background: t2Theme.soft }}
            >
              {matchState.team2}
            </span>
            <span className="mode-chip">
              {matchState.isGrandFinal
                ? '🏆 Grand Final (4 × 20 Ov)'
                : `${matchState.oversPerInnings} Overs${matchState.playoffRound ? ` · ${matchState.playoffRound}` : ''}`}
            </span>
          </div>

          <button type="button" onClick={() => setMatchState(null)}>
            🔄 New Match Setup
          </button>
        </div>
      </div>

      {/* PHASE: TOSS */}
      {matchState.phase === 'toss' && (
        <div className="record-card">
          <h2>🪙 THE TOSS — Make Your Call</h2>
          {!matchState.tossWinner ? (
            <div className="rcg-filter-bar centered">
              <button type="button" onClick={() => handleTossFlip('HEADS')}>
                🪙 {matchState.team1} Calls HEADS
              </button>
              <button type="button" onClick={() => handleTossFlip('TAILS')}>
                🪙 {matchState.team2} Calls TAILS
              </button>
            </div>
          ) : (
            <div>
              <p className="hero-metric">
                🎉 {matchState.tossWinner} won the toss!
              </p>
              <div className="rcg-filter-bar centered" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() =>
                    setMatchState({ ...matchState, electedTo: 'bat', phase: 'xi' })
                  }
                >
                  🏏 Elect to BAT First
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMatchState({ ...matchState, electedTo: 'bowl', phase: 'xi' })
                  }
                >
                  🎯 Elect to BOWL First
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PHASE: PLAYING XI */}
      {matchState.phase === 'xi' && (
        <div>
          <div className="record-card" style={{ marginBottom: 14 }}>
            <div className="entry-header">
              <div>
                <h2>📋 Select Playing XI</h2>
                <p className="rcg-meta-text">
                  Toss: {matchState.tossWinner} won &amp; elected to {matchState.electedTo} first
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMatchState(startMatchInnings(matchState))}
              >
                ✅ Confirm Playing XI &amp; Start Match →
              </button>
            </div>
          </div>

          <div className="rcg-profile-panels">
            <PlayingXISelector
              title={`${matchState.team1} Playing XI`}
              teamShort={matchState.team1}
              xi={matchState.xi1}
              onUpdateXI={(xi) => setMatchState({ ...matchState, xi1: xi })}
            />
            <PlayingXISelector
              title={`${matchState.team2} Playing XI`}
              teamShort={matchState.team2}
              xi={matchState.xi2}
              onUpdateXI={(xi) => setMatchState({ ...matchState, xi2: xi })}
            />
          </div>
        </div>
      )}

      {/* PHASE: LIVE MATCH */}
      {(matchState.phase === 'live' || matchState.phase === 'innings_break') && currentInn && (
        <div>
          {/* Live Scoreboard Header */}
          <div className="record-card director-scoreboard">
            <div className="rcg-card-top">
              <div>
                <span className="rcg-live-pill">
                  INNINGS {matchState.currentInningsIndex + 1}
                  {matchState.isGrandFinal ? ' OF 4' : ' OF 2'}
                </span>
                <h2 style={{ fontSize: '1.75rem', marginTop: 8 }}>
                  {currentInn.batTeam} {currentInn.runs}/{currentInn.wickets}{' '}
                  <small style={{ color: '#94a3b8' }}>
                    ({formatOvers(currentInn.legalBalls)} / {currentInn.oversLimit} ov)
                  </small>
                </h2>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div className="mode-chip">
                  CRR:{' '}
                  {currentInn.legalBalls > 0
                    ? (currentInn.runs / (currentInn.legalBalls / 6)).toFixed(2)
                    : '0.00'}
                </div>
                {currentInn.target !== null && (
                  <div style={{ marginTop: 8, color: '#fbbf24', fontWeight: 700 }}>
                    Target {currentInn.target} · Need{' '}
                    {Math.max(0, currentInn.target - currentInn.runs)} from{' '}
                    {Math.max(0, currentInn.oversLimit * 6 - currentInn.legalBalls)} balls
                    {' · RRR '}
                    {currentInn.oversLimit * 6 - currentInn.legalBalls > 0
                      ? (
                          (Math.max(0, currentInn.target - currentInn.runs) /
                            (currentInn.oversLimit * 6 - currentInn.legalBalls)) *
                          6
                        ).toFixed(2)
                      : '0.00'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Active Striker, Non-Striker, Bowler & Batting Intent */}
          {matchState.phase === 'live' && (
            <div className="dashboard-grid" style={{ marginTop: 14 }}>
              {[
                { label: 'Striker *', batter: currentInn.batters[currentInn.strikerIdx], isStriker: true },
                { label: 'Non-Striker', batter: currentInn.batters[currentInn.nonStrikerIdx], isStriker: false },
              ].map(({ label, batter, isStriker }) => {
                if (!batter) return null
                const sr =
                  batter.balls > 0 ? ((batter.runs / batter.balls) * 100).toFixed(1) : '0.0'
                return (
                  <div key={label} className="record-card">
                    <span className="mode-chip">{label}</span>
                    <h3 style={{ marginTop: 8 }}>
                      {batter.player} {isStriker ? '*' : ''}
                    </h3>
                    <p className="hero-metric">
                      {batter.runs} <small style={{ fontSize: '0.9rem' }}>({batter.balls})</small>
                    </p>
                    <p className="rcg-meta-text">
                      4s: {batter.fours} · 6s: {batter.sixes} · SR: {sr}
                    </p>
                  </div>
                )
              })}

              {/* Bowler & Change Bowler Control */}
              {(() => {
                const bw = currentInn.bowlers[currentInn.currentBowlerIdx]
                if (!bw) return null
                const econ =
                  bw.legalBalls > 0 ? (bw.runs / (bw.legalBalls / 6)).toFixed(2) : '0.00'
                const midOver = currentInn.legalBalls % 6 !== 0
                const maxBalls = getMaxBowlerOvers(currentInn.oversLimit) * 6

                return (
                  <div className="record-card">
                    <span className="mode-chip">Bowler</span>
                    <h3 style={{ marginTop: 8 }}>🎯 {bw.player}</h3>
                    <p className="hero-metric">
                      {bw.wickets}/{bw.runs}{' '}
                      <small style={{ fontSize: '0.9rem' }}>({formatOvers(bw.legalBalls)} ov)</small>
                    </p>
                    <p className="rcg-meta-text">Econ: {econ}</p>

                    <select
                      aria-label="Change Bowler"
                      disabled={midOver}
                      value={currentInn.currentBowlerIdx}
                      onChange={(e) => {
                        const newIdx = Number(e.target.value)
                        const updatedInns = matchState.innings.map((item, i) =>
                          i === matchState.currentInningsIndex
                            ? { ...item, currentBowlerIdx: newIdx }
                            : item
                        )
                        setMatchState({ ...matchState, innings: updatedInns })
                      }}
                    >
                      {currentInn.bowlers.map((candidate, idx) => {
                        const usedUp = candidate.legalBalls >= maxBalls
                        const consecutive = idx === currentInn.lastOverBowlerIdx
                        return (
                          <option
                            key={candidate.player}
                            value={idx}
                            disabled={usedUp || consecutive}
                          >
                            {candidate.player} ({formatOvers(candidate.legalBalls)}/{getMaxBowlerOvers(currentInn.oversLimit)} ov)
                            {consecutive ? ' [Prev Over]' : usedUp ? ' [Max]' : ''}
                          </option>
                        )
                      })}
                    </select>
                  </div>
                )
              })()}
            </div>
          )}

          {/* Batting Intent Bar + Simulation Controls */}
          {matchState.phase === 'live' && (
            <div className="record-card" style={{ marginTop: 14 }}>
              <div className="entry-header">
                <div>
                  <strong>⚡ Batting Intent:</strong>{' '}
                  {INTENTS.map((intentName) => (
                    <button
                      key={intentName}
                      type="button"
                      className={`intent-btn ${matchState.intent === intentName ? 'active-intent' : ''}`}
                      onClick={() => setMatchState({ ...matchState, intent: intentName })}
                    >
                      {intentName}
                    </button>
                  ))}
                </div>

                <div className="rcg-filter-bar" style={{ marginBottom: 0 }}>
                  <button type="button" onClick={() => setMatchState(stepBall(matchState))}>
                    ▶ Next Ball
                  </button>
                  <button type="button" onClick={() => setMatchState(stepOver(matchState))}>
                    ⏭ Next Over
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatchState(simulateRestOfInnings(matchState))}
                  >
                    ⏩ Simulate Innings
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatchState(simulateRestOfMatch(matchState))}
                  >
                    🏁 Simulate Match
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* INNINGS BREAK */}
          {matchState.phase === 'innings_break' && (
            <div className="record-card" style={{ marginTop: 14 }}>
              <h2>⏸️ Innings {matchState.currentInningsIndex + 1} Break</h2>
              <p className="hero-metric">
                {currentInn.batTeam}: {currentInn.runs}/{currentInn.wickets} ({formatOvers(currentInn.legalBalls)} ov)
              </p>

              {matchState.isGrandFinal && matchState.currentInningsIndex === 1 && (
                <div style={{ marginTop: 14 }}>
                  <p className="page-subtitle">
                    🏆 Grand Final 2nd Innings per Team: You can change Playing XI for Innings 3 &amp; 4 before resuming!
                  </p>
                  <div className="rcg-profile-panels">
                    <PlayingXISelector
                      title={`${matchState.team1} 2nd-Innings XI`}
                      teamShort={matchState.team1}
                      xi={matchState.xi1Inn2}
                      onUpdateXI={(xi) => setMatchState({ ...matchState, xi1Inn2: xi })}
                    />
                    <PlayingXISelector
                      title={`${matchState.team2} 2nd-Innings XI`}
                      teamShort={matchState.team2}
                      xi={matchState.xi2Inn2}
                      onUpdateXI={(xi) => setMatchState({ ...matchState, xi2Inn2: xi })}
                    />
                  </div>
                </div>
              )}

              <div className="archive-actions">
                <button
                  type="button"
                  onClick={() => setMatchState(startNextInnings(matchState))}
                >
                  ▶ Start Innings {matchState.currentInningsIndex + 2}
                </button>
                <button
                  type="button"
                  onClick={() => setMatchState(simulateRestOfMatch(matchState))}
                >
                  🏁 Simulate Rest of Match
                </button>
              </div>
            </div>
          )}

          {/* Commentary & Live Scorecard Tabs */}
          <div className="record-card" style={{ marginTop: 14 }}>
            <div className="rcg-filter-bar">
              <button
                type="button"
                className={`intent-btn ${activeTab === 'commentary' ? 'active-intent' : ''}`}
                onClick={() => setActiveTab('commentary')}
              >
                🎙️ Commentary
              </button>
              <button
                type="button"
                className={`intent-btn ${activeTab === 'scorecard' ? 'active-intent' : ''}`}
                onClick={() => {
                  setScorecardInnIdx(matchState.currentInningsIndex)
                  setActiveTab('scorecard')
                }}
              >
                📋 Scorecard
              </button>
            </div>

            {activeTab === 'commentary' ? (
              <div>
                {currentInn.commentary.length === 0 ? (
                  <p className="rcg-meta-text">Press Next Ball or Next Over to start live commentary.</p>
                ) : (
                  currentInn.commentary.map((line, i) => {
                    const isWkt = line.includes('OUT!')
                    const isBound = line.includes('FOUR!') || line.includes('SIX!')
                    return (
                      <p
                        key={i}
                        className="rcg-rank-row"
                        style={{
                          color: isWkt ? '#fb7185' : isBound ? '#34d399' : '#e2e8f0',
                          fontWeight: isWkt || isBound ? 700 : 400,
                        }}
                      >
                        <span>{line}</span>
                      </p>
                    )
                  })
                )}
              </div>
            ) : (
              <div>
                <div className="rcg-filter-bar">
                  {matchState.innings.map((inn, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`intent-btn ${scorecardInnIdx === i ? 'active-intent' : ''}`}
                      onClick={() => setScorecardInnIdx(i)}
                    >
                      Inn {i + 1}: {inn.batTeam} {inn.runs}/{inn.wickets}
                    </button>
                  ))}
                </div>

                {(() => {
                  const viewInn = matchState.innings[scorecardInnIdx] || currentInn
                  return (
                    <>
                      <h3>{viewInn.batTeam} Batting</h3>
                      <div className="table-container">
                        <table>
                          <thead>
                            <tr>
                              <th>Batter</th>
                              <th>Status</th>
                              <th>R</th>
                              <th>B</th>
                              <th>4s</th>
                              <th>6s</th>
                              <th>SR</th>
                            </tr>
                          </thead>
                          <tbody>
                            {viewInn.batters
                              .filter((b) => b.balls > 0 || b.out || viewInn.batters.indexOf(b) === viewInn.strikerIdx || viewInn.batters.indexOf(b) === viewInn.nonStrikerIdx)
                              .map((b) => (
                                <tr key={b.player}>
                                  <td>
                                    <strong>{b.player}</strong>
                                  </td>
                                  <td>{b.dismissal}</td>
                                  <td>
                                    <strong>{b.runs}</strong>
                                  </td>
                                  <td>{b.balls}</td>
                                  <td>{b.fours}</td>
                                  <td>{b.sixes}</td>
                                  <td>{b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0'}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>

                      <p style={{ marginTop: 10 }}>
                        Extras: wd {viewInn.extras.wd}, nb {viewInn.extras.nb} ·{' '}
                        <strong>
                          Total: {viewInn.runs}/{viewInn.wickets} ({formatOvers(viewInn.legalBalls)} ov)
                        </strong>
                      </p>

                      <h3>{viewInn.bowlTeam} Bowling</h3>
                      <div className="table-container">
                        <table>
                          <thead>
                            <tr>
                              <th>Bowler</th>
                              <th>O</th>
                              <th>R</th>
                              <th>W</th>
                              <th>Econ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {viewInn.bowlers
                              .filter((bw) => bw.legalBalls > 0 || bw.runs > 0)
                              .map((bw) => (
                                <tr key={bw.player}>
                                  <td>{bw.player}</td>
                                  <td>{formatOvers(bw.legalBalls)}</td>
                                  <td>{bw.runs}</td>
                                  <td>
                                    <strong>{bw.wickets}</strong>
                                  </td>
                                  <td>
                                    {bw.legalBalls > 0
                                      ? (bw.runs / (bw.legalBalls / 6)).toFixed(2)
                                      : '0.00'}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE: COMPLETED */}
      {matchState.phase === 'completed' && (() => {
        const previewObj = toSavedMatchObject(matchState)
        return (
          <div className="record-card">
            <span className="rcg-live-pill">MATCH COMPLETED</span>
            <h1>🏆 {previewObj.result}</h1>
            <p className="page-subtitle">
              {previewObj.team1}: <strong>{previewObj.score1}</strong> vs {previewObj.team2}:{' '}
              <strong>{previewObj.score2}</strong> · ⭐ Man of the Match:{' '}
              <strong>{previewObj.manOfTheMatch}</strong>
            </p>

            <div className="archive-actions">
              <button type="button" onClick={handleSaveCompletedMatch}>
                {savedMatchId ? '✅ Saved! (Click to Re-Save)' : '💾 Save Match to RCG (Table, Stats & Archive)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const reSim = simulateRestOfMatch(
                    createLiveMatchState({
                      team1: matchState.team1,
                      team2: matchState.team2,
                      oversPerInnings: matchState.oversPerInnings,
                      isPlayoff: matchState.isPlayoff,
                      playoffRound: matchState.playoffRound,
                      isGrandFinal: matchState.isGrandFinal,
                      simSlotKey: matchState.simSlotKey,
                    })
                  )
                  setMatchState(reSim)
                }}
              >
                🔄 Re-Simulate This Match
              </button>

              {matchState.isPlayoff && (
                <button type="button" onClick={() => navigate('/playoffs')}>
                  🏆 Back to Playoffs Bracket
                </button>
              )}
            </div>
          </div>
        )
      })()}
    </div>
  )
}

export default MatchDirector
