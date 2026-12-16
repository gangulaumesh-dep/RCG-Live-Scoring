import teamsData from '../data/teams'
import playersData from '../data/players'

/** Safely read and parse a JSON value from localStorage. */
export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

/** Safely serialize and write a value to localStorage. */
export function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

/** Return the active teams list (localStorage or default seed). */
export function getTeams() {
  return readStorage('teams', teamsData)
}

/** Return the active players list (localStorage or default seed). */
export function getPlayers() {
  return readStorage('players', playersData)
}

/** Convert cricket overs notation (e.g. 4.3 = 4 overs 3 balls) to decimal overs. */
export function toDecimalOvers(oversValue) {
  const num = Number.parseFloat(oversValue)
  if (!Number.isFinite(num) || num <= 0) return 0
  const whole = Math.floor(num)
  const balls = Math.round((num - whole) * 10)
  if (balls >= 6) return num
  return whole + balls / 6
}

/** Compute sorted points table standings with NRR and recent form from teams and matches. */
export function computePointsTable(teams = getTeams(), matches = readStorage('matches', [])) {
  const table = teams.map((team) => ({
    ...team,
    matches: 0,
    wins: 0,
    losses: 0,
    points: 0,
    runsScored: 0,
    runsConceded: 0,
    oversFaced: 0,
    oversBowled: 0,
    nrr: '0.00',
    form: [],
  }))

  matches.forEach((match) => {
    if (match.isPlayoff || match.isGrandFinal) return
    const team1 = table.find((t) => t.shortName === match.team1)
    const team2 = table.find((t) => t.shortName === match.team2)
    if (!team1 || !team2) return

    team1.matches += 1
    team2.matches += 1

    if (match.winner === team1.shortName) {
      team1.wins += 1
      team1.points += 2
      team2.losses += 1
      team1.form.push('W')
      team2.form.push('L')
    } else if (match.winner === team2.shortName) {
      team2.wins += 1
      team2.points += 2
      team1.losses += 1
      team2.form.push('W')
      team1.form.push('L')
    }

    const runs1 = Number.parseInt(match.score1, 10) || 0
    const runs2 = Number.parseInt(match.score2, 10) || 0
    const overs1 = toDecimalOvers(match.oversTeam1 ?? match.overs1)
    const overs2 = toDecimalOvers(match.oversTeam2 ?? match.overs2)

    if (overs1 > 0 && overs2 > 0) {
      team1.runsScored += runs1
      team1.runsConceded += runs2
      team1.oversFaced += overs1
      team1.oversBowled += overs2

      team2.runsScored += runs2
      team2.runsConceded += runs1
      team2.oversFaced += overs2
      team2.oversBowled += overs1
    }
  })

  table.forEach((team) => {
    const battingRate = team.oversFaced > 0 ? team.runsScored / team.oversFaced : 0
    const bowlingRate = team.oversBowled > 0 ? team.runsConceded / team.oversBowled : 0
    team.nrr = (battingRate - bowlingRate).toFixed(2)
    team.form = team.form.slice(-5)
  })

  return table.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points
    return Number(b.nrr) - Number(a.nrr)
  })
}

/** Role badge label helper. */
export function getRoleCategory(role) {
  if (role === 'BAT') return 'Batsman'
  if (role === 'WK') return 'Wicketkeeper'
  if (role === 'AR' || role === 'FAR' || role === 'SAR') return 'All-Rounder'
  return 'Bowler'
}

const TEAM_COLORS = {
  RES: { primary: '#f59e0b', soft: 'rgba(245, 158, 11, 0.16)' },
  RKS: { primary: '#ef4444', soft: 'rgba(239, 68, 68, 0.16)' },
  SLS: { primary: '#eab308', soft: 'rgba(234, 179, 8, 0.16)' },
  MRS: { primary: '#3b82f6', soft: 'rgba(59, 130, 246, 0.16)' },
  LMS: { primary: '#10b981', soft: 'rgba(16, 185, 129, 0.16)' },
  HRS: { primary: '#f97316', soft: 'rgba(249, 115, 22, 0.16)' },
  RFS: { primary: '#8b5cf6', soft: 'rgba(139, 92, 246, 0.16)' },
  AWS: { primary: '#06b6d4', soft: 'rgba(6, 182, 212, 0.16)' },
  GCP: { primary: '#6366f1', soft: 'rgba(99, 102, 241, 0.16)' },
  TDR: { primary: '#ec4899', soft: 'rgba(236, 72, 153, 0.16)' },
}

/** Return signature theme colors for a team shortName. */
export function getTeamTheme(shortName) {
  return TEAM_COLORS[shortName] || { primary: '#38bdf8', soft: 'rgba(56, 189, 248, 0.16)' }
}

export const DEFAULT_SEASON = 14


