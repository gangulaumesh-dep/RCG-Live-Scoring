import { useState } from 'react'
import {
  buildRatedPlayers,
  createInitialAuctionState,
  getNextBidIncrement,
  INITIAL_PURSE_CR,
  loadSavedAuction,
  MAX_SQUAD_SIZE,
  RETENTION_SLABS_CR,
  simulateBatchAuction,
  simulateSinglePlayerBidding,
} from '../utils/megaAuction'
import { getRatingBadgeInfo } from '../utils/playerRating'
import { getTeams, getTeamTheme, writeStorage } from '../utils/storage'

function MegaAuction() {
  const [auction, setAuction] = useState(
    () => loadSavedAuction() || createInitialAuctionState(6, false)
  )
  const [retentionTeam, setRetentionTeam] = useState('RES')
  const [selectedSet, setSelectedSet] = useState('ALL')
  const [userTeam, setUserTeam] = useState('')
  const [manualAssignTeam, setManualAssignTeam] = useState('')

  const saveState = (next) => {
    setAuction(next)
    writeStorage('season14Auction', next)
  }

  const teamsList = Object.values(auction.teams)
  const currentTeamState = auction.teams[retentionTeam]

  // Retention handlers
  const handleToggleRetain = (player) => {
    const tState = auction.teams[retentionTeam]
    const already = tState.squad.some((p) => p.id === player.id)

    let nextSquad
    if (already) {
      nextSquad = tState.squad.filter((p) => p.id !== player.id)
    } else {
      if (tState.squad.length >= auction.maxRetentions) {
        alert(`Max ${auction.maxRetentions} retentions allowed per team.`)
        return
      }
      nextSquad = [...tState.squad, player]
    }

    let spent = 0
    const repriced = nextSquad.map((p, idx) => {
      const price = RETENTION_SLABS_CR[idx] ?? 4
      spent += price
      return { ...p, team: retentionTeam, price, acquiredVia: 'Retained' }
    })

    const nextTeams = {
      ...auction.teams,
      [retentionTeam]: {
        ...tState,
        purse: Number((INITIAL_PURSE_CR - spent).toFixed(2)),
        rtmLeft: Math.max(0, auction.maxRetentions - repriced.length),
        squad: repriced,
      },
    }

    const retainedIds = new Set(
      Object.values(nextTeams).flatMap((t) => t.squad.map((p) => p.id))
    )
    const rated = buildRatedPlayers()
    const nextPool = rated
      .filter((p) => !retainedIds.has(p.id))
      .map((p) => ({
        ...p,
        prevTeam: p.team,
        status: 'pending',
        soldTo: null,
        soldPrice: 0,
      }))
      .sort((a, b) => b.rating - a.rating)

    saveState({
      ...auction,
      teams: nextTeams,
      pool: nextPool,
      currentPlayerId: nextPool[0]?.id || null,
      currentBid: nextPool[0]?.basePrice || 0.5,
      currentBidder: '',
    })
  }

  const handleAutoRetainAll = () => {
    const next = createInitialAuctionState(auction.maxRetentions, true)
    saveState({ ...next, phase: 'retention' })
  }

  const handleStartAuctionRoom = () => {
    const first = auction.pool.find((p) => p.status === 'pending')
    saveState({
      ...auction,
      phase: 'auction',
      currentPlayerId: first?.id || null,
      currentBid: first?.basePrice || 0.5,
      currentBidder: '',
    })
  }

  // Live Auction Room handlers
  const filteredPending = auction.pool.filter(
    (p) =>
      p.status === 'pending' &&
      (selectedSet === 'ALL' || p.set === selectedSet)
  )

  const currentPlayer =
    auction.pool.find((p) => p.id === auction.currentPlayerId && p.status === 'pending') ||
    filteredPending[0] ||
    null

  const selectPlayerFromDropdown = (id) => {
    const target = auction.pool.find((p) => p.id === Number(id))
    if (!target) return
    saveState({
      ...auction,
      currentPlayerId: target.id,
      currentBid: target.basePrice,
      currentBidder: '',
    })
  }

  const placeBid = (teamCode, amount = null) => {
    if (!currentPlayer || !teamCode) return
    const tState = auction.teams[teamCode]
    if (!tState) return
    if (tState.squad.length >= MAX_SQUAD_SIZE) {
      alert(`${teamCode} has already reached max squad size (${MAX_SQUAD_SIZE}).`)
      return
    }
    const nextAmount =
      amount !== null
        ? amount
        : auction.currentBidder
          ? Number((auction.currentBid + getNextBidIncrement(auction.currentBid)).toFixed(2))
          : currentPlayer.basePrice

    if (tState.purse < nextAmount) {
      alert(`${teamCode} only has ₹${tState.purse} Cr left!`)
      return
    }
    saveState({
      ...auction,
      currentBid: nextAmount,
      currentBidder: teamCode,
    })
  }

  const handleRunAiBid = () => {
    if (!currentPlayer) return
    const res = simulateSinglePlayerBidding(currentPlayer, auction.teams, userTeam)
    if (!res.sold) {
      alert(`AI teams passed on ${currentPlayer.name} at ₹${currentPlayer.basePrice} Cr.`)
      return
    }
    saveState({
      ...auction,
      currentBid: res.price,
      currentBidder: res.winner,
    })
  }

  const finalizeCurrentPlayer = (outcome, rtmTeam = '') => {
    if (!currentPlayer) return
    const nextTeams = { ...auction.teams }
    let logMsg = ''

    const nextPool = auction.pool.map((p) => {
      if (p.id !== currentPlayer.id) return p
      if (outcome === 'unsold') {
        logMsg = `❌ UNSOLD: ${p.name} (⭐${p.rating})`
        return { ...p, status: 'unsold' }
      }

      const buyer = rtmTeam || manualAssignTeam || auction.currentBidder
      if (!buyer) return p
      const bState = nextTeams[buyer]
      const finalPrice = auction.currentBidder ? auction.currentBid : p.basePrice
      if (bState.purse < finalPrice) {
        alert(`${buyer} does not have ₹${finalPrice} Cr left!`)
        return p
      }

      nextTeams[buyer] = {
        ...bState,
        purse: Number((bState.purse - finalPrice).toFixed(2)),
        rtmLeft: rtmTeam ? Math.max(0, bState.rtmLeft - 1) : bState.rtmLeft,
        squad: [
          ...bState.squad,
          {
            ...p,
            team: buyer,
            price: finalPrice,
            acquiredVia: rtmTeam ? 'RTM' : 'Auction',
          },
        ],
      }

      logMsg = `${rtmTeam ? '🃏 RTM' : '🔨 SOLD'}: ${p.name} (⭐${p.rating}) → ${buyer} for ₹${finalPrice} Cr`
      return { ...p, status: 'sold', soldTo: buyer, soldPrice: finalPrice }
    })

    if (!logMsg) {
      alert('Place a bid or select a team to assign before marking SOLD.')
      return
    }

    const nextPending = nextPool.find(
      (p) => p.status === 'pending' && (selectedSet === 'ALL' || p.set === selectedSet)
    ) || nextPool.find((p) => p.status === 'pending')

    setManualAssignTeam('')
    saveState({
      ...auction,
      teams: nextTeams,
      pool: nextPool,
      currentPlayerId: nextPending?.id || null,
      currentBid: nextPending?.basePrice || 0.5,
      currentBidder: '',
      logs: [logMsg, ...auction.logs].slice(0, 120),
    })
  }

  const handleBringUnsoldBack = () => {
    const nextPool = auction.pool.map((p) =>
      p.status === 'unsold' ? { ...p, status: 'pending' } : p
    )
    const first = nextPool.find((p) => p.status === 'pending')
    if (!first) {
      alert('No unsold players to bring back.')
      return
    }
    saveState({
      ...auction,
      phase: 'auction',
      pool: nextPool,
      currentPlayerId: first.id,
      currentBid: first.basePrice,
      currentBidder: '',
    })
  }

  const handleApplySquadsToSeason14 = () => {
    const newPlayers = []
    const baseTeams = getTeams()
    const updatedTeams = baseTeams.map((t) => {
      const aTeam = auction.teams[t.shortName]
      if (!aTeam) return t
      aTeam.squad.forEach((p) => {
        newPlayers.push({
          id: p.id,
          name: p.name,
          team: t.shortName,
          role: p.role,
        })
      })
      const capStillInTeam = aTeam.squad.some((p) => p.name === t.captain)
      const bestCap = aTeam.squad[0]?.name || t.captain
      return {
        ...t,
        captain: capStillInTeam ? t.captain : bestCap,
      }
    })

    writeStorage('players', newPlayers)
    writeStorage('teams', updatedTeams)
    const unsoldPool = auction.pool
      .filter((p) => p.status !== 'sold')
      .map((p) => ({ id: p.id, name: p.name, team: p.prevTeam, role: p.role }))
    writeStorage('availablePlayers', unsoldPool)

    saveState({ ...auction, appliedToSeason: true, phase: 'summary' })
    alert(`Applied Season 14 Mega Auction squads (${newPlayers.length} players) across all 10 teams!`)
  }

  const allRatedForTeam = buildRatedPlayers()
    .filter((p) => p.team === retentionTeam)
    .sort((a, b) => b.rating - a.rating)

  const sets = ['Marquee (90+)', 'Batsmen', 'Wicketkeepers', 'All-Rounders', 'Bowlers']
  const prevTeamState = currentPlayer ? auction.teams[currentPlayer.prevTeam] : null

  return (
    <div className="season-page">
      <h1>🔨 Season 14 IPL-Style Mega Auction</h1>
      <p className="page-subtitle">
        ₹120 Cr Purse · Rating-Guided Retentions &amp; RTM · Live Manual Bidding or AI Mega Auction Simulation
      </p>

      <div className="rcg-filter-bar centered">
        <select
          value={auction.phase}
          onChange={(e) => saveState({ ...auction, phase: e.target.value })}
        >
          <option value="retention">Phase 1: Retention &amp; Release</option>
          <option value="auction">Phase 2: Live Auction Room</option>
          <option value="summary">Phase 3: Final Squads &amp; Apply</option>
        </select>

        <button
          type="button"
          onClick={() => {
            if (window.confirm('Reset the Season 14 Mega Auction from scratch?')) {
              localStorage.removeItem('season14Auction')
              setAuction(createInitialAuctionState(6, false))
            }
          }}
        >
          ↩️ Reset Mega Auction
        </button>
      </div>

      {/* PHASE 1: RETENTION & RELEASE */}
      {auction.phase === 'retention' && (
        <div className="record-card">
          <div className="entry-header">
            <h2>🛡️ Phase 1: Team Retentions &amp; Releases (₹{INITIAL_PURSE_CR} Cr Purse)</h2>
            <div className="rcg-filter-bar" style={{ marginBottom: 0 }}>
              <select
                value={auction.maxRetentions}
                onChange={(e) =>
                  saveState(createInitialAuctionState(Number(e.target.value), false))
                }
              >
                <option value={6}>Max Retentions: 6 (IPL Mega)</option>
                <option value={5}>Max Retentions: 5</option>
                <option value={4}>Max Retentions: 4</option>
                <option value={0}>0 Retentions (Full Reset)</option>
              </select>

              <button type="button" onClick={handleAutoRetainAll}>
                🤖 Auto-Retain Top Rated (All 10 Teams)
              </button>

              <button type="button" onClick={handleStartAuctionRoom}>
                🚀 Enter Live Auction Room →
              </button>
            </div>
          </div>

          <div className="rcg-filter-bar">
            <select
              value={retentionTeam}
              onChange={(e) => setRetentionTeam(e.target.value)}
            >
              {teamsList.map((t) => (
                <option key={t.shortName} value={t.shortName}>
                  {t.shortName} - {t.name} (Retained: {t.squad.length}/{auction.maxRetentions} · ₹{t.purse} Cr)
                </option>
              ))}
            </select>

            <span className="mode-chip">
              Purse Left: ₹{currentTeamState?.purse} Cr · RTM Cards: {currentTeamState?.rtmLeft}
            </span>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Retain</th>
                  <th>Player</th>
                  <th>Role</th>
                  <th>Rating</th>
                  <th>Tier</th>
                  <th>Career Runs / Wkts</th>
                  <th>Retention Slab / Base</th>
                </tr>
              </thead>
              <tbody>
                {allRatedForTeam.map((p) => {
                  const retainedObj = currentTeamState?.squad.find((r) => r.id === p.id)
                  const badge = getRatingBadgeInfo(p.rating)
                  return (
                    <tr key={p.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(retainedObj)}
                          onChange={() => handleToggleRetain(p)}
                        />
                      </td>
                      <td>
                        <strong>{p.name}</strong>
                      </td>
                      <td>
                        <span className={`role-badge ${p.role}`}>{p.role}</span>
                      </td>
                      <td>
                        <strong style={{ color: badge.color }}>⭐ {p.rating}</strong>
                      </td>
                      <td style={{ color: badge.color }}>{badge.label}</td>
                      <td>
                        {p.careerRuns} R / {p.careerWickets} W
                      </td>
                      <td>
                        {retainedObj
                          ? `Retained ₹${retainedObj.price} Cr`
                          : `Pool Base ₹${p.basePrice} Cr`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PHASE 2: LIVE AUCTION ROOM */}
      {auction.phase === 'auction' && (
        <>
          <div className="record-card">
            <div className="entry-header">
              <h2>🎙️ Live Auction Room ({filteredPending.length} Pending)</h2>
              <div className="rcg-filter-bar" style={{ marginBottom: 0 }}>
                <select
                  value={userTeam}
                  onChange={(e) => setUserTeam(e.target.value)}
                >
                  <option value="">Control: Commissioner (All Teams)</option>
                  {teamsList.map((t) => (
                    <option key={t.shortName} value={t.shortName}>
                      Manage Team: {t.shortName} (₹{t.purse} Cr)
                    </option>
                  ))}
                </select>

                <select
                  value={selectedSet}
                  onChange={(e) => setSelectedSet(e.target.value)}
                >
                  <option value="ALL">All Auction Sets</option>
                  {sets.map((s) => (
                    <option key={s} value={s}>
                      Set: {s}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => saveState(simulateBatchAuction(auction, selectedSet))}
                  disabled={filteredPending.length === 0}
                >
                  ⚡ Auto-Sim Current Set
                </button>

                <button
                  type="button"
                  onClick={() => saveState(simulateBatchAuction(auction, 'ALL'))}
                >
                  🚀 Simulate Full Mega Auction
                </button>
              </div>
            </div>

            {currentPlayer ? (
              <div className="rcg-profile-panels">
                <div className="record-card" style={{ borderLeftColor: '#fbbf24' }}>
                  <div className="rcg-card-top">
                    <div>
                      <span className="mode-chip">{currentPlayer.set}</span>
                      <h2 style={{ fontSize: '1.5rem', marginTop: 8 }}>
                        {currentPlayer.name}
                      </h2>
                      <p className="rcg-sub">
                        Prev Team: <strong>{currentPlayer.prevTeam}</strong> ·{' '}
                        <span className={`role-badge ${currentPlayer.role}`}>
                          {currentPlayer.role}
                        </span>
                      </p>
                    </div>
                    <div className="stat-cell">
                      <span>Rating</span>
                      <strong style={{ color: '#fbbf24', fontSize: '1.35rem' }}>
                        ⭐ {currentPlayer.rating}
                      </strong>
                    </div>
                  </div>

                  <div className="rcg-stat-grid">
                    <div className="stat-cell">
                      <span>Career Runs</span>
                      <strong>{currentPlayer.careerRuns}</strong>
                    </div>
                    <div className="stat-cell">
                      <span>Career Wkts</span>
                      <strong>{currentPlayer.careerWickets}</strong>
                    </div>
                    <div className="stat-cell">
                      <span>Base Price</span>
                      <strong>₹{currentPlayer.basePrice} Cr</strong>
                    </div>
                  </div>

                  <div className="rcg-stat-grid">
                    <div className="stat-cell wide">
                      <span>Current Bid</span>
                      <strong className="hero-metric">₹{auction.currentBid} Cr</strong>
                    </div>
                    <div className="stat-cell">
                      <span>Highest Bidder</span>
                      <strong>{auction.currentBidder || 'None'}</strong>
                    </div>
                  </div>
                </div>

                <div className="record-card">
                  <h3>🎛️ Auction Controls (Your Hands)</h3>

                  <div className="rcg-filter-bar">
                    <select
                      value={currentPlayer.id}
                      onChange={(e) => selectPlayerFromDropdown(e.target.value)}
                    >
                      {filteredPending.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.role} · ⭐{p.rating} · ₹{p.basePrice} Cr)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rcg-filter-bar">
                    {userTeam && (
                      <button type="button" onClick={() => placeBid(userTeam)}>
                        🙋 Bid as {userTeam} (₹
                        {auction.currentBidder
                          ? Number(
                              (
                                auction.currentBid +
                                getNextBidIncrement(auction.currentBid)
                              ).toFixed(2)
                            )
                          : currentPlayer.basePrice}{' '}
                        Cr)
                      </button>
                    )}

                    <select
                      value={manualAssignTeam}
                      onChange={(e) => setManualAssignTeam(e.target.value)}
                    >
                      <option value="">Bid / Assign Team...</option>
                      {teamsList.map((t) => (
                        <option key={t.shortName} value={t.shortName}>
                          {t.shortName} (₹{t.purse} Cr · {t.squad.length}/{MAX_SQUAD_SIZE})
                        </option>
                      ))}
                    </select>

                    {manualAssignTeam && (
                      <button
                        type="button"
                        onClick={() => placeBid(manualAssignTeam)}
                      >
                        + Bid ({manualAssignTeam})
                      </button>
                    )}
                  </div>

                  <div className="rcg-filter-bar">
                    <button type="button" onClick={handleRunAiBid}>
                      🤖 Run AI Bid Round
                    </button>

                    <button
                      type="button"
                      onClick={() => finalizeCurrentPlayer('sold')}
                    >
                      🔨 SOLD
                    </button>

                    {prevTeamState &&
                      prevTeamState.rtmLeft > 0 &&
                      auction.currentBidder &&
                      auction.currentBidder !== currentPlayer.prevTeam && (
                        <button
                          type="button"
                          onClick={() =>
                            finalizeCurrentPlayer('sold', currentPlayer.prevTeam)
                          }
                        >
                          🃏 RTM ({currentPlayer.prevTeam} · {prevTeamState.rtmLeft} left)
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => finalizeCurrentPlayer('unsold')}
                    >
                      ❌ UNSOLD
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="archive-actions">
                <p>No pending players left in this set!</p>
                <button type="button" onClick={handleBringUnsoldBack}>
                  🔁 Bring Unsold Pool Back (Accelerated Round)
                </button>
                <button
                  type="button"
                  onClick={() => saveState({ ...auction, phase: 'summary' })}
                >
                  📋 Review Final Squads →
                </button>
              </div>
            )}
          </div>

          <div className="record-card" style={{ marginTop: 16 }}>
            <h2>📜 Live Auction Ticker</h2>
            {auction.logs.length === 0 ? (
              <p>No bids finalized yet.</p>
            ) : (
              auction.logs.slice(0, 10).map((log, i) => (
                <p key={i} className="rcg-rank-row">
                  <span>{log}</span>
                </p>
              ))
            )}
          </div>
        </>
      )}

      {/* 10-TEAM LIVE PURSE TRACKER (Visible in Auction & Summary) */}
      <div className="record-card" style={{ marginTop: 18 }}>
        <div className="entry-header">
          <h2>💼 10-Team Purse &amp; Squad Tracker</h2>
          {auction.phase === 'summary' && (
            <button type="button" onClick={handleApplySquadsToSeason14}>
              {auction.appliedToSeason
                ? '✅ Applied to Season 14 Squads (Click to Re-Apply)'
                : '✅ Finalize & Apply Squads to Season 14'}
            </button>
          )}
        </div>

        <div className="dashboard-grid">
          {teamsList.map((t) => {
            const theme = getTeamTheme(t.shortName)
            return (
              <div
                key={t.shortName}
                className="record-card"
                style={{ borderLeftColor: theme.primary }}
              >
                <h3 style={{ color: theme.primary }}>
                  {t.shortName} — {t.name}
                </h3>
                <p>
                  💰 Purse: <strong>₹{t.purse} Cr</strong> · 🃏 RTM: {t.rtmLeft}
                </p>
                <p>
                  👥 Squad: <strong>{t.squad.length}</strong> / {MAX_SQUAD_SIZE}
                </p>
                {auction.phase === 'summary' && (
                  <div style={{ marginTop: 8, fontSize: '0.84rem' }}>
                    {t.squad.map((p) => (
                      <p key={p.id} className="rcg-rank-row">
                        <span>
                          {p.name} ({p.role} · ⭐{p.rating})
                        </span>
                        <strong>₹{p.price}Cr</strong>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default MegaAuction
