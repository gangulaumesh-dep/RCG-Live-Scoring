import careerStats from '../data/careerStats'
import { DEFAULT_SEASON, getPlayers, readStorage, writeStorage } from './storage'
import { finalizeComputedRates, getOverallPlayerStats } from './updatePlayerStats'

export const MIN_ELIGIBLE_MATCHES = 5
export const MAX_SEASON_RUNS = 1000
export const MAX_SEASON_WICKETS = 30

/** Return bonus runs per batted match tier based on batting rank. */
export function getRankBonusPerMatch(rank) {
  if (rank <= 3) return 24
  if (rank <= 10) return 20
  if (rank <= 25) return 16
  if (rank <= 50) return 12
  if (rank <= 100) return 8
  return 5
}

/** Return bonus wickets per bowled match tier based on bowling rank (1-over 5-over league scaling). */
export function getBowlRankBonusPerMatch(rank) {
  if (rank <= 3) return 1.1
  if (rank <= 10) return 0.9
  if (rank <= 25) return 0.7
  if (rank <= 50) return 0.5
  return 0.3
}

/** Return batting role scaling weight for bonus runs. */
export function getRoleWeight(role) {
  if (role === 'BAT' || role === 'WK') return 1.0
  if (role === 'FAR' || role === 'SAR' || role === 'AR') return 0.75
  return 0.35
}

/** Return bowling role scaling weight for bonus wickets. */
export function getBowlRoleWeight(role) {
  if (role === 'FB' || role === 'SB' || role === 'BOWL') return 1.0
  if (role === 'FAR' || role === 'SAR' || role === 'AR') return 0.75
  return 0.3
}

/**
 * Compute season rankings & formula-based bonus runs AND bonus wickets.
 * Eligibility & Caps:
 *   - Batting Bonus Runs: battingMatches >= 5; season total (league + bonus) capped at 1000.
 *   - Bowling Bonus Wickets: bowlingMatches >= 5; season total (league + bonus) capped at 30.
 */
export function calculateSeasonBonusPreview(scaleMultiplier = 1.0) {
  const players = getPlayers()
  const seasonStats = readStorage('seasonPlayerStats', {})

  const activeEntries = Object.entries(seasonStats)
    .filter(([, stat]) => (stat.matches || 0) > 0)
    .map(([name, stat]) => {
      const meta = players.find((p) => p.name === name)
      const career = careerStats[name]
      const battingMatches = stat.battingMatches ?? (stat.balls > 0 || stat.runs > 0 ? stat.matches : 0)
      const bowlingMatches = stat.bowlingMatches ?? (stat.overs > 0 || stat.wickets > 0 ? stat.matches : 0)

      const batPoints =
        (stat.runs || 0) * 2 +
        (stat.fifties || 0) * 25 +
        (stat.hundreds || 0) * 50

      const bowlPoints =
        (stat.wickets || 0) * 20 +
        (stat.threeWickets || 0) * 30 +
        (stat.fiveWickets || 0) * 50

      return {
        name,
        team: meta?.team || '-',
        role: meta?.role || 'BAT',
        matches: stat.matches || 0,
        battingMatches,
        bowlingMatches,
        currentRuns: stat.runs || 0,
        currentWickets: stat.wickets || 0,
        batPoints,
        bowlPoints,
        perfPoints: batPoints + bowlPoints,
        careerRuns: career?.runs || 0,
        careerWickets: career?.wickets || 0,
      }
    })

  const batRanked = [...activeEntries].sort((a, b) => {
    if (b.batPoints !== a.batPoints) return b.batPoints - a.batPoints
    if (b.currentRuns !== a.currentRuns) return b.currentRuns - a.currentRuns
    return b.careerRuns - a.careerRuns
  })
  const batRankMap = {}
  batRanked.forEach((p, idx) => {
    batRankMap[p.name] = idx + 1
  })

  const bowlRanked = [...activeEntries].sort((a, b) => {
    if (b.bowlPoints !== a.bowlPoints) return b.bowlPoints - a.bowlPoints
    if (b.currentWickets !== a.currentWickets) return b.currentWickets - a.currentWickets
    return b.careerWickets - a.careerWickets
  })
  const bowlRankMap = {}
  bowlRanked.forEach((p, idx) => {
    bowlRankMap[p.name] = idx + 1
  })

  const overallSorted = [...activeEntries].sort((a, b) => {
    if (b.perfPoints !== a.perfPoints) return b.perfPoints - a.perfPoints
    if (b.currentRuns !== a.currentRuns) return b.currentRuns - a.currentRuns
    return b.currentWickets - a.currentWickets
  })

  return overallSorted.map((entry, idx) => {
    const rank = idx + 1
    const batRank = batRankMap[entry.name]
    const bowlRank = bowlRankMap[entry.name]

    const batEligible = entry.battingMatches >= MIN_ELIGIBLE_MATCHES
    const bowlEligible = entry.bowlingMatches >= MIN_ELIGIBLE_MATCHES

    const ratePerMatch = getRankBonusPerMatch(batRank)
    const roleWeight = getRoleWeight(entry.role)
    const rawBonusRuns = batEligible
      ? Math.round(entry.battingMatches * ratePerMatch * roleWeight * scaleMultiplier)
      : 0
    const bonusRuns = Math.max(0, Math.min(rawBonusRuns, MAX_SEASON_RUNS - entry.currentRuns))

    const bowlRatePerMatch = getBowlRankBonusPerMatch(bowlRank)
    const bowlRoleWeight = getBowlRoleWeight(entry.role)
    const rawBonusWickets = bowlEligible
      ? Math.round(entry.bowlingMatches * bowlRatePerMatch * bowlRoleWeight * scaleMultiplier)
      : 0
    const bonusWickets = Math.max(
      0,
      Math.min(rawBonusWickets, MAX_SEASON_WICKETS - entry.currentWickets)
    )

    return {
      ...entry,
      rank,
      batRank,
      bowlRank,
      batEligible,
      bowlEligible,
      ratePerMatch,
      roleWeight,
      bowlRatePerMatch,
      bowlRoleWeight,
      bonusRuns,
      bonusWickets,
      projectedRuns: Math.min(MAX_SEASON_RUNS, entry.currentRuns + bonusRuns),
      projectedWickets: Math.min(MAX_SEASON_WICKETS, entry.currentWickets + bonusWickets),
    }
  })
}

/** Apply calculated season-end bonus runs & wickets to seasonPlayerStats and seasonBonusHistory. */
export function applySeasonEndBonusRuns(season = DEFAULT_SEASON, scaleMultiplier = 1.0) {
  const seasonKey = String(season)
  const bonusHistory = readStorage('seasonBonusHistory', {})
  if (bonusHistory[seasonKey]) {
    return { alreadyApplied: true, rows: [] }
  }

  const preview = calculateSeasonBonusPreview(scaleMultiplier)
  if (preview.length === 0) {
    return { empty: true, rows: [] }
  }

  const seasonStats = readStorage('seasonPlayerStats', {})
  const bonuses = {}
  const wicketBonuses = {}

  preview.forEach((row) => {
    if (row.bonusRuns > 0) bonuses[row.name] = row.bonusRuns
    if (row.bonusWickets > 0) wicketBonuses[row.name] = row.bonusWickets

    if (seasonStats[row.name]) {
      seasonStats[row.name].runs = Math.min(
        MAX_SEASON_RUNS,
        (seasonStats[row.name].runs || 0) + row.bonusRuns
      )
      seasonStats[row.name].wickets = Math.min(
        MAX_SEASON_WICKETS,
        (seasonStats[row.name].wickets || 0) + row.bonusWickets
      )
      finalizeComputedRates(seasonStats[row.name])
    }
  })

  bonusHistory[seasonKey] = {
    season: Number(season),
    multiplier: scaleMultiplier,
    appliedAt: new Date().toISOString(),
    bonuses,
    wicketBonuses,
  }

  writeStorage('seasonBonusHistory', bonusHistory)
  writeStorage('seasonPlayerStats', seasonStats)
  writeStorage('allTimePlayerStats', getOverallPlayerStats())

  return { alreadyApplied: false, rows: preview }
}

/** Undo/reset applied season-end bonus runs & wickets for a given season. */
export function resetSeasonEndBonusRuns(season) {
  const seasonKey = String(season)
  const bonusHistory = readStorage('seasonBonusHistory', {})
  if (!bonusHistory[seasonKey]) return false

  const removedRuns = bonusHistory[seasonKey].bonuses || {}
  const removedWickets = bonusHistory[seasonKey].wicketBonuses || {}
  delete bonusHistory[seasonKey]
  writeStorage('seasonBonusHistory', bonusHistory)

  const seasonStats = readStorage('seasonPlayerStats', {})
  Object.entries(removedRuns).forEach(([name, bonusRuns]) => {
    if (seasonStats[name]) {
      seasonStats[name].runs = Math.max(0, (seasonStats[name].runs || 0) - (Number(bonusRuns) || 0))
      finalizeComputedRates(seasonStats[name])
    }
  })
  Object.entries(removedWickets).forEach(([name, bonusWkts]) => {
    if (seasonStats[name]) {
      seasonStats[name].wickets = Math.max(
        0,
        (seasonStats[name].wickets || 0) - (Number(bonusWkts) || 0)
      )
      finalizeComputedRates(seasonStats[name])
    }
  })

  writeStorage('seasonPlayerStats', seasonStats)
  writeStorage('allTimePlayerStats', getOverallPlayerStats())
  return true
}
