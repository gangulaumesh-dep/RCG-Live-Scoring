import { getPlayers, getRoleCategory } from './storage'
import { calculatePlayerRating } from './playerRating'
import { calculateMatchPOTM, getOverallPlayerStats, getSeasonPlayerStats } from './updatePlayerStats'

export const INTENTS = ['Defensive', 'Balanced', 'Aggressive', 'Attack']

const INTENT_PROFILES = {
  Defensive: { dot: 0.42, one: 0.38, two: 0.08, three: 0.01, four: 0.07, six: 0.015, wicket: 0.025 },
  Balanced: { dot: 0.30, one: 0.34, two: 0.11, three: 0.02, four: 0.13, six: 0.055, wicket: 0.045 },
  Aggressive: { dot: 0.23, one: 0.28, two: 0.10, three: 0.02, four: 0.19, six: 0.112, wicket: 0.068 },
  Attack: { dot: 0.20, one: 0.21, two: 0.08, three: 0.02, four: 0.22, six: 0.175, wicket: 0.095 },
}

/** Auto-pick the best Playing XI (11 players) for a team, ordered batsmen -> AR -> bowlers. */
export function autoSelectPlayingXI(teamShort) {
  const players = getPlayers()
  const overall = getOverallPlayerStats()
  const season = getSeasonPlayerStats()

  const squad = players
    .filter((p) => p.team === teamShort)
    .map((p) => ({
      ...p,
      category: getRoleCategory(p.role),
      rating: calculatePlayerRating(p, overall[p.name], season[p.name]),
    }))

  const bats = squad.filter((p) => p.category === 'Batsman').sort((a, b) => b.rating - a.rating)
  const wks = squad.filter((p) => p.category === 'Wicketkeeper').sort((a, b) => b.rating - a.rating)
  const ars = squad.filter((p) => p.category === 'All-Rounder').sort((a, b) => b.rating - a.rating)
  const bowls = squad.filter((p) => p.category === 'Bowler').sort((a, b) => b.rating - a.rating)

  const picked = []
  const usedIds = new Set()
  const take = (arr, n) => {
    for (const p of arr) {
      if (picked.length >= 11 || n <= 0) break
      if (!usedIds.has(p.id)) {
        usedIds.add(p.id)
        picked.push(p)
        n -= 1
      }
    }
  }

  take(wks, 1)
  take(bats, 4)
  take(ars, 3)
  take(bowls, 3)

  // Fill remaining slots up to 11 by highest rating
  const remaining = [...squad].filter((p) => !usedIds.has(p.id)).sort((a, b) => b.rating - a.rating)
  take(remaining, 11 - picked.length)

  const orderWeight = { Batsman: 1, Wicketkeeper: 2, 'All-Rounder': 3, Bowler: 4 }
  return picked.sort((a, b) => {
    const wa = orderWeight[a.category] || 5
    const wb = orderWeight[b.category] || 5
    if (wa !== wb) return wa - wb
    return b.rating - a.rating
  })
}

export function getMaxBowlerOvers(oversPerInnings) {
  if (oversPerInnings <= 5) return 1
  if (oversPerInnings <= 10) return 2
  return Math.max(1, Math.ceil(oversPerInnings / 5))
}

function buildInningsState(batTeam, bowlTeam, batXI, bowlXI, oversLimit, target = null) {
  const batters = batXI.map((p) => ({
    player: p.name,
    role: p.role,
    rating: p.rating || 70,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    notOut: true,
    dismissal: 'not out',
    out: false,
  }))

  const bowlersPool = [...bowlXI].sort((a, b) => {
    const isBowlA = ['FB', 'SB', 'BOWL', 'FAR', 'SAR', 'AR'].includes(a.role) ? 1 : 0
    const isBowlB = ['FB', 'SB', 'BOWL', 'FAR', 'SAR', 'AR'].includes(b.role) ? 1 : 0
    if (isBowlB !== isBowlA) return isBowlB - isBowlA
    return (b.rating || 70) - (a.rating || 70)
  })

  const bowlers = bowlersPool.map((p) => ({
    player: p.name,
    role: p.role,
    rating: p.rating || 70,
    legalBalls: 0,
    runs: 0,
    wickets: 0,
  }))

  return {
    batTeam,
    bowlTeam,
    oversLimit,
    target,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wd: 0, nb: 0 },
    batters,
    strikerIdx: 0,
    nonStrikerIdx: 1,
    nextBatterIdx: 2,
    bowlers,
    currentBowlerIdx: 0,
    lastOverBowlerIdx: -1,
    commentary: [],
    completed: false,
  }
}

/** Create a new Cricket Director-style match state (supports 5-over, 20-over playoff, or 4-innings Grand Final). */
export function createLiveMatchState({
  team1,
  team2,
  oversPerInnings = 5,
  isPlayoff = false,
  playoffRound = '',
  isGrandFinal = false,
  simSlotKey = '',
}) {
  const xi1 = autoSelectPlayingXI(team1)
  const xi2 = autoSelectPlayingXI(team2)

  return {
    id: Date.now(),
    phase: 'toss', // 'toss' | 'xi' | 'live' | 'innings_break' | 'completed'
    team1,
    team2,
    oversPerInnings: Number(oversPerInnings) || 5,
    isPlayoff,
    playoffRound,
    isGrandFinal,
    simSlotKey,
    tossCall: '',
    tossWinner: '',
    electedTo: '',
    xi1,
    xi2,
    xi1Inn2: xi1.map((p) => ({ ...p })),
    xi2Inn2: xi2.map((p) => ({ ...p })),
    currentInningsIndex: 0, // 0, 1 (and 2, 3 for Grand Final)
    innings: [],
    intent: 'Balanced',
  }
}

export function formatOvers(legalBalls) {
  const o = Math.floor(legalBalls / 6)
  const b = legalBalls % 6
  return `${o}.${b}`
}

export function startMatchInnings(state) {
  const { team1, team2, tossWinner, electedTo, oversPerInnings, xi1, xi2 } = state
  const firstBat = electedTo === 'bat' ? tossWinner : tossWinner === team1 ? team2 : team1
  const firstBowl = firstBat === team1 ? team2 : team1
  const batXI = firstBat === team1 ? xi1 : xi2
  const bowlXI = firstBowl === team1 ? xi1 : xi2

  const inn1 = buildInningsState(firstBat, firstBowl, batXI, bowlXI, oversPerInnings, null)
  return {
    ...state,
    phase: 'live',
    currentInningsIndex: 0,
    innings: [inn1],
  }
}

export function startNextInnings(state) {
  const nextIdx = state.currentInningsIndex + 1
  const prevInn = state.innings[state.currentInningsIndex]
  const { team1, oversPerInnings, isGrandFinal, xi1, xi2, xi1Inn2, xi2Inn2 } = state

  let nextBat
  let nextBowl
  if (nextIdx === 1) {
    nextBat = prevInn.bowlTeam
    nextBowl = prevInn.batTeam
  } else if (nextIdx === 2) {
    nextBat = state.innings[0].batTeam
    nextBowl = state.innings[0].bowlTeam
  } else {
    nextBat = state.innings[1].batTeam
    nextBowl = state.innings[1].bowlTeam
  }

  const useSecondXI = isGrandFinal && nextIdx >= 2
  const batXI = nextBat === team1 ? (useSecondXI ? xi1Inn2 : xi1) : (useSecondXI ? xi2Inn2 : xi2)
  const bowlXI = nextBowl === team1 ? (useSecondXI ? xi1Inn2 : xi1) : (useSecondXI ? xi2Inn2 : xi2)

  let target = null
  if (!isGrandFinal && nextIdx === 1) {
    target = prevInn.runs + 1
  } else if (isGrandFinal && nextIdx === 3) {
    const teamATotal = state.innings[0].runs + state.innings[2].runs
    const teamBInn1 = state.innings[1].runs
    target = Math.max(1, teamATotal - teamBInn1 + 1)
  }

  const newInn = buildInningsState(nextBat, nextBowl, batXI, bowlXI, oversPerInnings, target)
  return {
    ...state,
    phase: 'live',
    currentInningsIndex: nextIdx,
    innings: [...state.innings, newInn],
  }
}

/** Pick next eligible bowler automatically (respecting max overs & no consecutive overs). */
export function findNextEligibleBowlerIdx(inn) {
  const maxBalls = getMaxBowlerOvers(inn.oversLimit) * 6
  const candidates = inn.bowlers
    .map((b, idx) => ({ b, idx }))
    .filter(({ b, idx }) => b.legalBalls < maxBalls && idx !== inn.lastOverBowlerIdx)

  if (candidates.length > 0) return candidates[0].idx
  const fallback = inn.bowlers.findIndex((b) => b.legalBalls < maxBalls)
  return fallback >= 0 ? fallback : 0
}

function rollDelivery(striker, bowler, intent) {
  const prof = INTENT_PROFILES[intent] || INTENT_PROFILES.Balanced
  const edge = ((striker?.rating || 70) - (bowler?.rating || 70)) * 0.0022

  // 4% chance of wide/no-ball extra
  if (Math.random() < 0.04) {
    return { extra: Math.random() < 0.75 ? 'wd' : 'nb', runs: 1 }
  }

  const wktProb = Math.max(0.015, Math.min(0.16, prof.wicket - edge * 0.8))
  const sixProb = Math.max(0.01, prof.six + edge * 0.9)
  const fourProb = Math.max(0.04, prof.four + edge * 0.9)
  const threeProb = prof.three
  const twoProb = prof.two
  const oneProb = prof.one

  const r = Math.random()
  if (r < wktProb) return { outcome: 'W', runs: 0 }
  if (r < wktProb + sixProb) return { outcome: '6', runs: 6 }
  if (r < wktProb + sixProb + fourProb) return { outcome: '4', runs: 4 }
  if (r < wktProb + sixProb + fourProb + threeProb) return { outcome: '3', runs: 3 }
  if (r < wktProb + sixProb + fourProb + threeProb + twoProb) return { outcome: '2', runs: 2 }
  if (r < wktProb + sixProb + fourProb + threeProb + twoProb + oneProb) return { outcome: '1', runs: 1 }
  return { outcome: '0', runs: 0 }
}

/** Simulate 1 delivery in the active innings. */
export function stepBall(state, intentOverride = null) {
  if (state.phase !== 'live') return state
  const idx = state.currentInningsIndex
  const inn = state.innings[idx]
  if (!inn || inn.completed) return state

  const intent = intentOverride || state.intent || 'Balanced'
  const batters = inn.batters.map((b) => ({ ...b }))
  const bowlers = inn.bowlers.map((bw) => ({ ...bw }))
  const extras = { ...inn.extras }

  let { strikerIdx, nonStrikerIdx, nextBatterIdx, currentBowlerIdx, lastOverBowlerIdx } = inn
  const striker = batters[strikerIdx]
  const bowler = bowlers[currentBowlerIdx]
  if (!striker || !bowler) return state

  const roll = rollDelivery(striker, bowler, intent)
  let runs = inn.runs
  let wickets = inn.wickets
  let legalBalls = inn.legalBalls
  let commLine

  if (roll.extra) {
    runs += 1
    bowler.runs += 1
    extras[roll.extra] += 1
    commLine = `${formatOvers(legalBalls)} - ${bowler.player} to ${striker.player}: ${
      roll.extra === 'wd' ? 'Wide ball, 1 extra run.' : 'No ball! 1 extra run.'
    }`
  } else {
    legalBalls += 1
    striker.balls += 1
    bowler.legalBalls += 1

    const ballLabel = formatOvers(legalBalls)
    if (roll.outcome === 'W') {
      wickets += 1
      bowler.wickets += 1
      striker.out = true
      striker.notOut = false
      striker.dismissal = `b ${bowler.player}`
      commLine = `${ballLabel} - OUT! ${bowler.player} strikes! ${striker.player} departs for ${striker.runs} (${striker.balls}).`

      if (wickets < 10 && nextBatterIdx < batters.length) {
        strikerIdx = nextBatterIdx
        nextBatterIdx += 1
      }
    } else {
      runs += roll.runs
      striker.runs += roll.runs
      bowler.runs += roll.runs
      if (roll.runs === 4) {
        striker.fours += 1
        commLine = `${ballLabel} - FOUR! Crisp boundary by ${striker.player} off ${bowler.player}!`
      } else if (roll.runs === 6) {
        striker.sixes += 1
        commLine = `${ballLabel} - HUGE SIX! ${striker.player} launches ${bowler.player} over the ropes!`
      } else if (roll.runs === 0) {
        commLine = `${ballLabel} - ${bowler.player} to ${striker.player}: Dot ball.`
      } else {
        commLine = `${ballLabel} - ${bowler.player} to ${striker.player}: ${roll.runs} run${roll.runs > 1 ? 's' : ''}.`
      }

      if (roll.runs % 2 === 1) {
        const tmp = strikerIdx
        strikerIdx = nonStrikerIdx
        nonStrikerIdx = tmp
      }
    }

    // End of over: swap strike & mark lastOverBowlerIdx
    if (legalBalls % 6 === 0 && wickets < 10) {
      const tmp = strikerIdx
      strikerIdx = nonStrikerIdx
      nonStrikerIdx = tmp
      lastOverBowlerIdx = currentBowlerIdx
    }
  }

  const maxBalls = inn.oversLimit * 6
  const chasedTarget = inn.target !== null && runs >= inn.target
  const allOut = wickets >= Math.min(10, batters.length - 1)
  const oversDone = legalBalls >= maxBalls
  const completed = chasedTarget || allOut || oversDone

  // Auto-advance bowler if over just finished and innings continues
  if (!completed && !roll.extra && legalBalls % 6 === 0) {
    const tempInn = { ...inn, bowlers, lastOverBowlerIdx }
    currentBowlerIdx = findNextEligibleBowlerIdx(tempInn)
  }

  const updatedInn = {
    ...inn,
    runs,
    wickets,
    legalBalls,
    extras,
    batters,
    bowlers,
    strikerIdx,
    nonStrikerIdx,
    nextBatterIdx,
    currentBowlerIdx,
    lastOverBowlerIdx,
    commentary: [commLine, ...inn.commentary].slice(0, 80),
    completed,
  }

  const nextInnings = state.innings.map((item, i) => (i === idx ? updatedInn : item))
  const totalInningsExpected = state.isGrandFinal ? 4 : 2

  let nextPhase = 'live'
  if (completed) {
    const isFinalInnings = idx + 1 >= totalInningsExpected
    nextPhase = isFinalInnings ? 'completed' : 'innings_break'
  }

  return {
    ...state,
    phase: nextPhase,
    innings: nextInnings,
  }
}

/** Simulate the remainder of the current over. */
export function stepOver(state, intentOverride = null) {
  let next = state
  if (next.phase !== 'live') return next
  const startBalls = next.innings[next.currentInningsIndex].legalBalls
  const targetEnd = Math.floor(startBalls / 6) * 6 + 6

  let guard = 0
  while (
    next.phase === 'live' &&
    next.innings[next.currentInningsIndex].legalBalls < targetEnd &&
    guard < 18
  ) {
    next = stepBall(next, intentOverride)
    guard += 1
  }
  return next
}

/** Simulate the rest of the current innings. */
export function simulateRestOfInnings(state, intentOverride = null) {
  let next = state
  let guard = 0
  while (next.phase === 'live' && guard < 300) {
    next = stepBall(next, intentOverride)
    guard += 1
  }
  return next
}

/** Simulate the entire remaining match across all innings. */
export function simulateRestOfMatch(state, intentOverride = null) {
  let next = state
  if (next.phase === 'toss' || next.phase === 'xi') {
    const tossWinner = next.tossWinner || (Math.random() < 0.5 ? next.team1 : next.team2)
    const electedTo = next.electedTo || (Math.random() < 0.5 ? 'bat' : 'bowl')
    next = startMatchInnings({ ...next, tossWinner, electedTo })
  }

  let guard = 0
  while (next.phase !== 'completed' && guard < 1200) {
    if (next.phase === 'innings_break') {
      next = startNextInnings(next)
    } else if (next.phase === 'live') {
      next = simulateRestOfInnings(next, intentOverride)
    }
    guard += 1
  }
  return next
}

/** Convert completed live match state into standard RCG match object for saving. */
export function toSavedMatchObject(state) {
  const playersMeta = getPlayers()
  const inn1 = state.innings[0]
  const inn2 = state.innings[1]
  const inn3 = state.innings[2]
  const inn4 = state.innings[3]

  const mapBat = (inn) =>
    inn?.batters
      .filter((b) => b.balls > 0 || b.out)
      .map((b) => ({
        player: b.player,
        runs: b.runs,
        balls: b.balls,
        notOut: b.notOut,
      })) || []

  const mapBowl = (inn) =>
    inn?.bowlers
      .filter((bw) => bw.legalBalls > 0 || bw.runs > 0 || bw.wickets > 0)
      .map((bw) => ({
        player: bw.player,
        overs: Number(formatOvers(bw.legalBalls)),
        runs: bw.runs,
        wickets: bw.wickets,
      })) || []

  let winner = state.team1
  let result = ''

  if (state.isGrandFinal && inn3 && inn4) {
    const tA = inn1.batTeam
    const tB = inn2.batTeam
    const totA = inn1.runs + inn3.runs
    const totB = inn2.runs + inn4.runs
    if (totA === totB) {
      winner = tA
      result = `${winner} won Grand Final (Super Over)`
    } else {
      winner = totA > totB ? tA : tB
      result = `${winner} won Grand Final (${totA} vs ${totB})`
    }
  } else if (inn1 && inn2) {
    if (inn1.runs === inn2.runs) {
      winner = inn2.batTeam
      result = `${winner} won (Super Over)`
    } else if (inn2.runs > inn1.runs) {
      winner = inn2.batTeam
      result = `${winner} won by ${10 - inn2.wickets} wickets`
    } else {
      winner = inn1.batTeam
      result = `${winner} won by ${inn1.runs - inn2.runs} runs`
    }
  }

  const batting1 = mapBat(inn1)
  const bowling1 = mapBowl(inn1)
  const batting2 = mapBat(inn2)
  const bowling2 = mapBowl(inn2)
  const batting3 = mapBat(inn3)
  const bowling3 = mapBowl(inn3)
  const batting4 = mapBat(inn4)
  const bowling4 = mapBowl(inn4)

  const manOfTheMatch = calculateMatchPOTM({
    batting: batting1,
    bowling: bowling1,
    batting2,
    bowling2,
    batting3,
    bowling3,
    batting4,
    bowling4,
    winner,
    playersMeta,
  })

  const score1Raw = inn1 ? `${inn1.runs}/${inn1.wickets}` : '0/0'
  const score2Raw = inn2 ? `${inn2.runs}/${inn2.wickets}` : '0/0'
  const score3Raw = inn3 ? `${inn3.runs}/${inn3.wickets}` : ''
  const score4Raw = inn4 ? `${inn4.runs}/${inn4.wickets}` : ''

  const team1IsFirst = inn1?.batTeam === state.team1

  return {
    id: state.id,
    isPlayoff: state.isPlayoff,
    playoffRound: state.playoffRound,
    isGrandFinal: state.isGrandFinal,
    simSlotKey: state.simSlotKey || '',
    team1: state.team1,
    team2: state.team2,
    score1: state.isGrandFinal
      ? `${score1Raw} & ${score3Raw} (${(inn1?.runs || 0) + (inn3?.runs || 0)})`
      : team1IsFirst
        ? score1Raw
        : score2Raw,
    score2: state.isGrandFinal
      ? `${score2Raw} & ${score4Raw} (${(inn2?.runs || 0) + (inn4?.runs || 0)})`
      : team1IsFirst
        ? score2Raw
        : score1Raw,
    inn1Score: score1Raw,
    inn2Score: score2Raw,
    inn3Score: score3Raw,
    inn4Score: score4Raw,
    oversTeam1: inn1 ? formatOvers(inn1.legalBalls) : String(state.oversPerInnings),
    oversTeam2: inn2 ? formatOvers(inn2.legalBalls) : String(state.oversPerInnings),
    tossWinner: state.tossWinner,
    electedTo: state.electedTo,
    winner,
    manOfTheMatch,
    battingTeam: inn1?.batTeam || state.team1,
    bowlingTeam: inn1?.bowlTeam || state.team2,
    battingTeam2: inn2?.batTeam || state.team2,
    bowlingTeam2: inn2?.bowlTeam || state.team1,
    ...(state.isGrandFinal
      ? {
          battingTeam3: inn3?.batTeam || state.team1,
          bowlingTeam3: inn3?.bowlTeam || state.team2,
          battingTeam4: inn4?.batTeam || state.team2,
          bowlingTeam4: inn4?.bowlTeam || state.team1,
          batting3,
          bowling3,
          batting4,
          bowling4,
        }
      : {}),
    batting: batting1,
    bowling: bowling1,
    batting2,
    bowling2,
    result,
  }
}
