import { useState } from 'react'
import { calculatePlayerRating, getBasePriceCr, getRatingBadgeInfo } from '../utils/playerRating'
import { getPlayers, getTeams, readStorage, writeStorage } from '../utils/storage'
import { getOverallPlayerStats, getSeasonPlayerStats } from '../utils/updatePlayerStats'

function SquadManagement() {
  const [teams, setTeams] = useState(() => getTeams())
  const [players, setPlayers] = useState(() => getPlayers())
  const [availablePlayers, setAvailablePlayers] = useState(() =>
    readStorage('availablePlayers', [])
  )

  const [selectedTeam, setSelectedTeam] = useState(() => teams[0]?.shortName || 'RES')
  const [selectedPlayer, setSelectedPlayer] = useState('')
  const [newPlayerName, setNewPlayerName] = useState('')
  const [newPlayerRole, setNewPlayerRole] = useState('BAT')
  const [selectedCaptain, setSelectedCaptain] = useState('')
  const [transferPlayerId, setTransferPlayerId] = useState('')
  const [transferTargetTeam, setTransferTargetTeam] = useState('')
  const [sortSquadBy, setSortSquadBy] = useState('rating-asc')
  const [releaseThreshold, setReleaseThreshold] = useState(65)

  const overallStats = getOverallPlayerStats()
  const seasonStats = getSeasonPlayerStats()

  const getPlayerRating = (player) =>
    calculatePlayerRating(player, overallStats[player.name], seasonStats[player.name])

  const releasePlayer = (id) => {
    const playerToRelease = players.find((p) => p.id === id)
    if (!playerToRelease) return

    const updatedPlayers = players.filter((p) => p.id !== id)
    const updatedAvailable = [...availablePlayers, playerToRelease]

    setPlayers(updatedPlayers)
    setAvailablePlayers(updatedAvailable)

    writeStorage('players', updatedPlayers)
    writeStorage('availablePlayers', updatedAvailable)
  }

  const releaseLowRatedPlayers = () => {
    const toRelease = players.filter(
      (p) => p.team === selectedTeam && getPlayerRating(p) < releaseThreshold
    )
    if (toRelease.length === 0) {
      alert(`No players in ${selectedTeam} have rating below ${releaseThreshold}.`)
      return
    }
    if (
      !window.confirm(
        `Release ${toRelease.length} player(s) from ${selectedTeam} rated below ${releaseThreshold}? (${toRelease
          .map((p) => `${p.name} ⭐${getPlayerRating(p)}`)
          .join(', ')})`
      )
    ) {
      return
    }

    const releaseIds = new Set(toRelease.map((p) => p.id))
    const updatedPlayers = players.filter((p) => !releaseIds.has(p.id))
    const updatedAvailable = [...availablePlayers, ...toRelease]

    setPlayers(updatedPlayers)
    setAvailablePlayers(updatedAvailable)
    writeStorage('players', updatedPlayers)
    writeStorage('availablePlayers', updatedAvailable)
  }

  const addPlayer = () => {
    if (!selectedPlayer) return

    const playerToAdd = availablePlayers.find(
      (p) => p.id === Number(selectedPlayer)
    )
    if (!playerToAdd) return

    const updatedPlayers = [
      ...players,
      {
        ...playerToAdd,
        team: selectedTeam,
      },
    ]

    const updatedAvailable = availablePlayers.filter(
      (p) => p.id !== Number(selectedPlayer)
    )

    setPlayers(updatedPlayers)
    setAvailablePlayers(updatedAvailable)

    writeStorage('players', updatedPlayers)
    writeStorage('availablePlayers', updatedAvailable)
    setSelectedPlayer('')
  }

  const transferPlayer = () => {
    if (!transferPlayerId || !transferTargetTeam) return
    const updatedPlayers = players.map((p) =>
      p.id === Number(transferPlayerId) ? { ...p, team: transferTargetTeam } : p
    )
    setPlayers(updatedPlayers)
    writeStorage('players', updatedPlayers)
    setTransferPlayerId('')
    setTransferTargetTeam('')
    alert('Player transferred!')
  }

  const createNewPlayer = () => {
    const trimmed = newPlayerName.trim()
    if (!trimmed) return

    const newPlayer = {
      id: Date.now(),
      name: trimmed,
      role: newPlayerRole,
      team: selectedTeam,
    }

    const updatedPlayers = [...players, newPlayer]
    setPlayers(updatedPlayers)
    writeStorage('players', updatedPlayers)

    setNewPlayerName('')
    setNewPlayerRole('BAT')
  }

  const changeCaptain = () => {
    if (!selectedCaptain) return

    const updatedTeams = teams.map((team) =>
      team.shortName === selectedTeam
        ? { ...team, captain: selectedCaptain }
        : team
    )

    setTeams(updatedTeams)
    writeStorage('teams', updatedTeams)
    setSelectedCaptain('')

    alert(`${selectedCaptain} is now captain of ${selectedTeam}`)
  }

  const teamSquad = players
    .filter((player) => player.team === selectedTeam)
    .map((p) => ({ ...p, rating: getPlayerRating(p) }))
    .sort((a, b) => {
      if (sortSquadBy === 'rating-asc') return a.rating - b.rating
      if (sortSquadBy === 'rating-desc') return b.rating - a.rating
      return a.name.localeCompare(b.name)
    })

  const lowRatedCount = teamSquad.filter((p) => p.rating < releaseThreshold).length

  return (
    <div className="squad-management-page">
      <h1>👥 Squad &amp; Rating-Based Releases</h1>

      <div className="rcg-filter-bar centered">
        <select
          value={selectedTeam}
          onChange={(e) => {
            setSelectedTeam(e.target.value)
            setSelectedCaptain('')
            setTransferPlayerId('')
          }}
        >
          {teams.map((team) => (
            <option key={team.id} value={team.shortName}>
              {team.shortName} - {team.name}
            </option>
          ))}
        </select>

        <select value={sortSquadBy} onChange={(e) => setSortSquadBy(e.target.value)}>
          <option value="rating-asc">Sort Squad: Lowest Rating First (Release Candidates)</option>
          <option value="rating-desc">Sort Squad: Highest Rating First (Keep Core)</option>
          <option value="name">Sort Squad: Name (A-Z)</option>
        </select>
      </div>

      {/* Rating-Guided Release Advisor */}
      <div className="record-card" style={{ marginBottom: 16 }}>
        <h2>💡 Post-Season Release Advisor ({selectedTeam})</h2>
        <p className="page-subtitle">
          Players are rated 45–99 from Season 1+ career stats and current season form. Lower-rated players are highlighted for release before Mega Auction.
        </p>
        <div className="rcg-filter-bar centered" style={{ marginBottom: 0 }}>
          <select
            value={releaseThreshold}
            onChange={(e) => setReleaseThreshold(Number(e.target.value))}
          >
            <option value={55}>Recommend Release: Rating &lt; 55</option>
            <option value={60}>Recommend Release: Rating &lt; 60</option>
            <option value={65}>Recommend Release: Rating &lt; 65</option>
            <option value={70}>Recommend Release: Rating &lt; 70</option>
            <option value={75}>Recommend Release: Rating &lt; 75</option>
          </select>

          <button
            type="button"
            onClick={releaseLowRatedPlayers}
            disabled={lowRatedCount === 0}
          >
            ⚡ Release {lowRatedCount} Low-Rated (&lt;{releaseThreshold}) Players
          </button>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="record-card">
          <h2>➕ Create New Player</h2>

          <input
            type="text"
            placeholder="Player Name"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
          />

          <select
            value={newPlayerRole}
            onChange={(e) => setNewPlayerRole(e.target.value)}
          >
            <option value="BAT">BAT</option>
            <option value="WK">WK</option>
            <option value="FAR">FAR</option>
            <option value="SAR">SAR</option>
            <option value="AR">AR</option>
            <option value="FB">FB</option>
            <option value="SB">SB</option>
            <option value="BOWL">BOWL</option>
          </select>

          <button onClick={createNewPlayer}>Create Player</button>
        </div>

        <div className="record-card">
          <h2>Available Pool ({availablePlayers.length})</h2>

          {availablePlayers.length === 0 ? (
            <p>No released players in the pool.</p>
          ) : (
            availablePlayers.slice(0, 8).map((player) => (
              <p key={player.id}>
                {player.name} ({player.role} · ⭐{getPlayerRating(player)})
              </p>
            ))
          )}
        </div>

        <div className="record-card">
          <h2>➕ Add From Pool</h2>

          <select
            value={selectedPlayer}
            onChange={(e) => setSelectedPlayer(e.target.value)}
          >
            <option value="">Select Player</option>
            {availablePlayers.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name} ({player.role} · ⭐{getPlayerRating(player)})
              </option>
            ))}
          </select>

          <button onClick={addPlayer}>Add To {selectedTeam}</button>
        </div>

        <div className="record-card">
          <h2>🔄 Quick Transfer</h2>

          <select
            value={transferPlayerId}
            onChange={(e) => setTransferPlayerId(e.target.value)}
          >
            <option value="">Select {selectedTeam} Player</option>
            {teamSquad.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role} · ⭐{p.rating})
              </option>
            ))}
          </select>

          <select
            value={transferTargetTeam}
            onChange={(e) => setTransferTargetTeam(e.target.value)}
          >
            <option value="">Select Target Team</option>
            {teams
              .filter((t) => t.shortName !== selectedTeam)
              .map((t) => (
                <option key={t.id} value={t.shortName}>
                  {t.shortName} - {t.name}
                </option>
              ))}
          </select>

          <button onClick={transferPlayer}>Transfer Player</button>
        </div>

        <div className="record-card">
          <h2>👑 Change Captain</h2>

          <p>
            Current Captain:{' '}
            {teams.find((t) => t.shortName === selectedTeam)?.captain}
          </p>

          <select
            value={selectedCaptain}
            onChange={(e) => setSelectedCaptain(e.target.value)}
          >
            <option value="">Select Captain</option>
            {teamSquad.map((player) => (
              <option key={player.id} value={player.name}>
                {player.name}
              </option>
            ))}
          </select>

          <button onClick={changeCaptain}>Save Captain</button>
        </div>
      </div>

      <div className="record-card" style={{ marginTop: 16 }}>
        <h2>
          {selectedTeam} Squad ({teamSquad.length})
        </h2>

        <div className="squad-pill-grid">
          {teamSquad.map((player) => {
            const badge = getRatingBadgeInfo(player.rating)
            const recommendRelease = player.rating < releaseThreshold
            return (
              <div
                key={player.id}
                className="squad-pill-item"
                style={
                  recommendRelease
                    ? { borderColor: 'rgba(251, 113, 133, 0.55)', background: 'rgba(251, 113, 133, 0.08)' }
                    : undefined
                }
              >
                <div>
                  <strong>{player.name}</strong>{' '}
                  <span className={`role-badge ${player.role}`}>{player.role}</span>
                  <div style={{ fontSize: '0.78rem', color: badge.color, marginTop: 4 }}>
                    ⭐ {player.rating} ({badge.label}) · Base ₹{getBasePriceCr(player.rating)} Cr
                  </div>
                </div>
                <button onClick={() => releasePlayer(player.id)}>Release</button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default SquadManagement
