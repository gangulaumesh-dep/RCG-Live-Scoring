import { useState } from 'react'
import { getPlayers, getTeams, readStorage, writeStorage } from '../utils/storage'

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

  const teamSquad = players.filter((player) => player.team === selectedTeam)

  return (
    <div className="squad-management-page">
      <h1>👥 Squad Management</h1>

      <h2>Select Team</h2>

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
            availablePlayers.map((player) => (
              <p key={player.id}>
                {player.name} ({player.role})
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
                {player.name} ({player.role})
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
                {p.name} ({p.role})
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

      <div className="record-card">
        <h2>
          {selectedTeam} Squad ({teamSquad.length})
        </h2>

        <div className="squad-pill-grid">
          {teamSquad.map((player) => (
            <div key={player.id} className="squad-pill-item">
              <span>
                {player.name} <span className={`role-badge ${player.role}`}>{player.role}</span>
              </span>
              <button onClick={() => releasePlayer(player.id)}>Release</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default SquadManagement
