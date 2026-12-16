import careerStats from '../data/careerStats'
import { DEFAULT_SEASON, readStorage, writeStorage } from './storage'

export function createEmptyStat(base = null) {
  if (base) {
    return {
      ...base,
      battingMatches: 0,
      bowlingMatches: 0,
      baselineRuns: base.runs || 0,
      baselineMatches: base.matches || 0,
      baselineAverage: base.average || 0,
      newMatches: 0,
      newRuns: 0,
    }
  }
  return {
    matches: 0,
    battingMatches: 0,
    bowlingMatches: 0,
    runs: 0,
    balls: 0,
    highestScore: 0,
    highestScoreDisplay: '0',
    average: 0,
    strikeRate: 0,
    fifties: 0,
    hundreds: 0,
    wickets: 0,
    overs: 0,
    runsConceded: 0,
    bestFigures: '0/0',
    bestWickets: 0,
    bestRuns: 999,
    bowlAverage: 0,
    economy: 0,
    threeWickets: 0,
    fiveWickets: 0,
    baselineRuns: 0,
    baselineMatches: 0,
    baselineAverage: 0,
    newMatches: 0,
    newRuns: 0,
  }
}

function ensurePlayer(stats, name, appearedInMatch, includeCareerBaseline = false) {
  if (!stats[name]) {
    const base = includeCareerBaseline ? careerStats[name] || null : null
    stats[name] = createEmptyStat(base)
  }
  if (!appearedInMatch.has(name)) {
    appearedInMatch.add(name)
    stats[name].matches += 1
    stats[name].newMatches = (stats[name].newMatches || 0) + 1
  }
}

export function finalizeComputedRates(entry) {
  entry.strikeRate =
    entry.balls > 0 ? Number(((entry.runs / entry.balls) * 100).toFixed(2)) : entry.strikeRate || 0

  if (entry.baselineAverage > 0 && entry.baselineRuns > 0) {
    const baselineOuts = entry.baselineRuns / entry.baselineAverage
    const totalOuts = baselineOuts + (entry.newMatches || 0)
    entry.average = totalOuts > 0 ? Number((entry.runs / totalOuts).toFixed(2)) : entry.baselineAverage
  } else {
    entry.average = entry.matches > 0 ? Number((entry.runs / entry.matches).toFixed(2)) : 0
  }

  entry.economy =
    entry.overs > 0 ? Number((entry.runsConceded / entry.overs).toFixed(2)) : entry.economy || 0

  entry.bowlAverage =
    entry.wickets > 0 ? Number((entry.runsConceded / entry.wickets).toFixed(2)) : entry.bowlAverage || 0
}

function applyBattingInnings(stats, innings, appearedInMatch, battedInMatch, includeCareerBaseline) {
  innings?.forEach((player) => {
    if (!player?.player) return
    ensurePlayer(stats, player.player, appearedInMatch, includeCareerBaseline)
    const entry = stats[player.player]

    if (!battedInMatch.has(player.player)) {
      battedInMatch.add(player.player)
      entry.battingMatches = (entry.battingMatches || 0) + 1
    }

    const runs = Number(player.runs) || 0
    const balls = Number(player.balls) || 0
    const notOut = Boolean(player.notOut)

    entry.runs += runs
    entry.newRuns = (entry.newRuns || 0) + runs
    entry.balls += balls

    const hsDisp = `${runs}${notOut ? '*' : ''}`
    if (
      runs > entry.highestScore ||
      (runs === entry.highestScore && notOut && !String(entry.highestScoreDisplay).endsWith('*'))
    ) {
      entry.highestScore = runs
      entry.highestScoreDisplay = hsDisp
    }
    if (runs >= 50 && runs < 100) {
      entry.fifties += 1
    }
    if (runs >= 100) {
      entry.hundreds += 1
    }
    finalizeComputedRates(entry)
  })
}

function applyBowlingInnings(stats, innings, appearedInMatch, bowledInMatch, includeCareerBaseline) {
  innings?.forEach((player) => {
    if (!player?.player) return
    ensurePlayer(stats, player.player, appearedInMatch, includeCareerBaseline)
    const entry = stats[player.player]

    if (!bowledInMatch.has(player.player)) {
      bowledInMatch.add(player.player)
      entry.bowlingMatches = (entry.bowlingMatches || 0) + 1
    }

    const wickets = Math.max(0, Number(player.wickets) || 0)
    const runs = Math.max(0, Number(player.runs) || 0)
    const overs = Math.max(0, Number(player.overs) || 0)

    entry.wickets += wickets
    entry.overs = Number((entry.overs + overs).toFixed(1))
    entry.runsConceded += runs

    if (
      wickets > entry.bestWickets ||
      (wickets === entry.bestWickets && runs < entry.bestRuns)
    ) {
      entry.bestWickets = wickets
      entry.bestRuns = runs
      entry.bestFigures = `${wickets}/${runs}`
    }

    if (wickets >= 3) entry.threeWickets += 1
    if (wickets >= 5) entry.fiveWickets += 1
    finalizeComputedRates(entry)
  })
}

/** Apply a single match (2 innings or 4-innings Grand Final) to a stats map. */
export function applyMatchToStats(stats, match, includeCareerBaseline = false) {
  const appearedInMatch = new Set()
  const battedInMatch = new Set()
  const bowledInMatch = new Set()

  applyBattingInnings(stats, match.batting, appearedInMatch, battedInMatch, includeCareerBaseline)
  applyBowlingInnings(stats, match.bowling, appearedInMatch, bowledInMatch, includeCareerBaseline)
  applyBattingInnings(stats, match.batting2, appearedInMatch, battedInMatch, includeCareerBaseline)
  applyBowlingInnings(stats, match.bowling2, appearedInMatch, bowledInMatch, includeCareerBaseline)

  if (match.batting3?.length) {
    applyBattingInnings(stats, match.batting3, appearedInMatch, battedInMatch, includeCareerBaseline)
  }
  if (match.bowling3?.length) {
    applyBowlingInnings(stats, match.bowling3, appearedInMatch, bowledInMatch, includeCareerBaseline)
  }
  if (match.batting4?.length) {
    applyBattingInnings(stats, match.batting4, appearedInMatch, battedInMatch, includeCareerBaseline)
  }
  if (match.bowling4?.length) {
    applyBowlingInnings(stats, match.bowling4, appearedInMatch, bowledInMatch, includeCareerBaseline)
  }
}

function applySavedBonuses(combined, bonusHistory) {
  Object.values(bonusHistory).forEach((seasonBonus) => {
    const runBonuses = seasonBonus?.bonuses || {}
    const wicketBonuses = seasonBonus?.wicketBonuses || {}

    Object.entries(runBonuses).forEach(([name, bonusRuns]) => {
      if (!combined[name]) {
        combined[name] = createEmptyStat(careerStats[name] || null)
      }
      combined[name].runs += Number(bonusRuns) || 0
      finalizeComputedRates(combined[name])
    })

    Object.entries(wicketBonuses).forEach(([name, bonusWkts]) => {
      if (!combined[name]) {
        combined[name] = createEmptyStat(careerStats[name] || null)
      }
      combined[name].wickets += Number(bonusWkts) || 0
      finalizeComputedRates(combined[name])
    })
  })
}

/** Build overall career stats (Season 1-12 SQL baseline + Season 13+ matches + applied season bonuses). */
export function getOverallPlayerStats() {
  const combined = {}
  Object.entries(careerStats).forEach(([name, base]) => {
    combined[name] = createEmptyStat(base)
  })

  const allTimeMatches = readStorage('allTimeMatches', [])
  allTimeMatches.forEach((match) => {
    applyMatchToStats(combined, match, true)
  })

  const bonusHistory = readStorage('seasonBonusHistory', {})
  applySavedBonuses(combined, bonusHistory)

  return combined
}

/** Build current season stats. */
export function getSeasonPlayerStats() {
  return readStorage('seasonPlayerStats', {})
}

/** Incrementally update season and all-time player stats in localStorage for a new match. */
export function updatePlayerStats(match) {
  const seasonStats = readStorage('seasonPlayerStats', {})
  applyMatchToStats(seasonStats, match, false)
  writeStorage('seasonPlayerStats', seasonStats)

  const overall = getOverallPlayerStats()
  writeStorage('allTimePlayerStats', overall)
}

/** Rebuild a player stats map in localStorage from a list of matches. */
export function recalculatePlayerStats(matches, storageKey) {
  if (storageKey === 'allTimePlayerStats') {
    const combined = {}
    Object.entries(careerStats).forEach(([name, base]) => {
      combined[name] = createEmptyStat(base)
    })
    matches.forEach((match) => {
      applyMatchToStats(combined, match, true)
    })
    const bonusHistory = readStorage('seasonBonusHistory', {})
    applySavedBonuses(combined, bonusHistory)
    writeStorage('allTimePlayerStats', combined)
    return
  }

  const rebuilt = {}
  matches.forEach((match) => {
    applyMatchToStats(rebuilt, match, false)
  })
  const currentSeason = String(localStorage.getItem('currentSeason') || DEFAULT_SEASON)
  const bonusHistory = readStorage('seasonBonusHistory', {})
  const currentEntry = bonusHistory[currentSeason]
  if (currentEntry) {
    Object.entries(currentEntry.bonuses || {}).forEach(([name, bonusRuns]) => {
      if (rebuilt[name]) {
        rebuilt[name].runs += Number(bonusRuns) || 0
        finalizeComputedRates(rebuilt[name])
      }
    })
    Object.entries(currentEntry.wicketBonuses || {}).forEach(([name, bonusWkts]) => {
      if (rebuilt[name]) {
        rebuilt[name].wickets += Number(bonusWkts) || 0
        finalizeComputedRates(rebuilt[name])
      }
    })
  }
  writeStorage(storageKey, rebuilt)
}

/** Auto-calculate the best Player of the Match from a match's scorecards. */
export function calculateMatchPOTM({
  batting = [],
  bowling = [],
  batting2 = [],
  bowling2 = [],
  batting3 = [],
  bowling3 = [],
  batting4 = [],
  bowling4 = [],
  winner = '',
  playersMeta = [],
}) {
  const scores = {}
  const addScore = (name, pts) => {
    if (!name) return
    scores[name] = (scores[name] || 0) + pts
  }

  const scoreBat = (rows) => {
    rows?.forEach((b) => {
      if (!b?.player) return
      const r = Number(b.runs) || 0
      const balls = Number(b.balls) || 0
      const srBonus = balls > 0 && r >= 15 ? (r / balls) * 4 : 0
      const milestone = (r >= 50 ? 20 : 0) + (r >= 100 ? 40 : 0) + (r >= 30 ? 8 : 0)
      addScore(b.player, r * 1.5 + milestone + srBonus)
    })
  }

  const scoreBowl = (rows) => {
    rows?.forEach((bw) => {
      if (!bw?.player) return
      const w = Number(bw.wickets) || 0
      const r = Number(bw.runs) || 0
      const ov = Number(bw.overs) || 0
      const econBonus = ov > 0 && r / ov <= 7 ? 10 : 0
      const milestone = (w >= 3 ? 20 : 0) + (w >= 5 ? 35 : 0)
      addScore(bw.player, w * 25 + milestone + econBonus)
    })
  }

  ;[batting, batting2, batting3, batting4].forEach(scoreBat)
  ;[bowling, bowling2, bowling3, bowling4].forEach(scoreBowl)

  if (winner && playersMeta.length) {
    Object.keys(scores).forEach((name) => {
      const team = playersMeta.find((p) => p.name === name)?.team
      if (team === winner) scores[name] += 12
    })
  }

  const top = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]
  return top ? top[0] : ''
}

/** Auto-calculate Player of the Season (POTM / POTS) from season stats & match POTM awards. */
export function calculateSeasonPOTM(seasonStats = getSeasonPlayerStats(), matches = readStorage('matches', [])) {
  const potmCounts = {}
  matches.forEach((m) => {
    if (m?.manOfTheMatch) {
      potmCounts[m.manOfTheMatch] = (potmCounts[m.manOfTheMatch] || 0) + 1
    }
  })

  const ranked = Object.entries(seasonStats)
    .map(([name, s]) => {
      const pts =
        (s.runs || 0) * 2 +
        (s.fifties || 0) * 25 +
        (s.hundreds || 0) * 50 +
        (s.wickets || 0) * 20 +
        (s.threeWickets || 0) * 30 +
        (s.fiveWickets || 0) * 50 +
        (potmCounts[name] || 0) * 35
      return { name, pts }
    })
    .sort((a, b) => b.pts - a.pts)

  return ranked[0]?.name || ''
}

/**
 * Save a simulated match while automatically deleting any older simulation
 * matching `replaceId` or `newMatch.simSlotKey` to prevent duplicate records.
 */
export function saveOrReplaceSimulatedMatch(newMatch, replaceId = null) {
  const shouldRemove = (m) =>
    (replaceId !== null && m.id === replaceId) ||
    (Boolean(newMatch.simSlotKey) && m.simSlotKey === newMatch.simSlotKey)

  const seasonMatches = readStorage('matches', [])
  const filteredSeason = seasonMatches.filter((m) => !shouldRemove(m))
  const updatedSeason = [...filteredSeason, newMatch]
  writeStorage('matches', updatedSeason)

  const allTimeMatches = readStorage('allTimeMatches', [])
  const filteredAllTime = allTimeMatches.filter((m) => !shouldRemove(m))
  const updatedAllTime = [...filteredAllTime, newMatch]
  writeStorage('allTimeMatches', updatedAllTime)

  if (filteredSeason.length !== seasonMatches.length) {
    recalculatePlayerStats(updatedSeason, 'seasonPlayerStats')
    recalculatePlayerStats(updatedAllTime, 'allTimePlayerStats')
  } else {
    updatePlayerStats(newMatch)
  }

  return updatedSeason
}

