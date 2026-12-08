import careerStats from '../data/careerStats'
import { getPlayers } from './storage'
import { calculateMatchPOTM } from './updatePlayerStats'

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pickSquad(teamShort, players, offset = 0) {
  const squad = players.filter((p) => p.team === teamShort)
  const batsmen = squad.filter((p) => p.role === 'BAT' || p.role === 'WK')
  const allRounders = squad.filter((p) => ['AR', 'FAR', 'SAR'].includes(p.role))
  const bowlers = squad.filter((p) => ['FB', 'SB', 'BOWL'].includes(p.role))

  // Rotate slightly if offset > 0 (e.g. Grand Final 2nd innings Playing 11 change)
  const rotate = (arr) => (arr.length > 1 && offset > 0 ? [...arr.slice(offset % arr.length), ...arr.slice(0, offset % arr.length)] : arr)

  const orderedBat = [...rotate(batsmen), ...rotate(allRounders), ...rotate(bowlers)]
  const orderedBowl = [...rotate(bowlers), ...rotate(allRounders)]
  return { orderedBat, orderedBowl }
}

function simulateInnings(batTeam, bowlTeam, totalOvers, players, offset = 0) {
  const { orderedBat } = pickSquad(batTeam, players, offset)
  const { orderedBowl } = pickSquad(bowlTeam, players, offset)

  const numBatsmen = totalOvers <= 5 ? randInt(3, 5) : randInt(6, 9)
  const numBowlers = totalOvers <= 5 ? Math.min(5, orderedBowl.length) : Math.min(5, orderedBowl.length)

  const batters = orderedBat.slice(0, numBatsmen)
  const bowlers = orderedBowl.slice(0, numBowlers)

  let totalRuns = 0
  const maxBalls = totalOvers * 6
  let remainingBalls = maxBalls

  const batting = batters.map((p, idx) => {
    const baseSR = careerStats[p.name]?.strikeRate || 140
    const balls =
      idx === batters.length - 1
        ? Math.max(1, remainingBalls)
        : Math.max(2, Math.min(remainingBalls - (batters.length - idx - 1), randInt(4, Math.ceil(maxBalls / 3))))
    remainingBalls = Math.max(0, remainingBalls - balls)
    const rawRuns = Math.max(0, Math.round((balls * (baseSR + randInt(-35, 45))) / 100))
    totalRuns += rawRuns
    const notOut = idx >= batters.length - 2 && Math.random() > 0.35
    return {
      player: p.name,
      runs: rawRuns,
      balls,
      notOut,
    }
  })

  const wicketsLost = Math.min(10, Math.max(1, batters.filter((b, i) => !batting[i].notOut).length))
  let wktsToAssign = wicketsLost
  let runsRemaining = totalRuns

  const bowling = bowlers.map((p, idx) => {
    const overs = totalOvers <= 5 ? 1 : Math.max(1, Math.floor(totalOvers / bowlers.length))
    const isLast = idx === bowlers.length - 1
    const runs = isLast ? Math.max(0, runsRemaining) : Math.min(runsRemaining, Math.max(2, Math.round(totalRuns / bowlers.length) + randInt(-5, 6)))
    runsRemaining = Math.max(0, runsRemaining - runs)
    const w = isLast ? wktsToAssign : Math.min(wktsToAssign, randInt(0, 2))
    wktsToAssign = Math.max(0, wktsToAssign - w)
    return {
      player: p.name,
      overs,
      runs,
      wickets: w,
    }
  })

  return {
    scoreStr: `${totalRuns}/${wicketsLost}`,
    runs: totalRuns,
    wickets: wicketsLost,
    overs: String(totalOvers),
    batting,
    bowling,
  }
}

/** Simulate a league or playoff match of given overs (default 5) between two teams. */
export function simulateLeagueMatch(team1, team2, totalOvers = 5) {
  const oversCount = Math.max(1, Number(totalOvers) || 5)
  const players = getPlayers()
  const tossWinner = Math.random() < 0.5 ? team1 : team2
  const electedTo = Math.random() < 0.5 ? 'bat' : 'bowl'
  const batFirst = electedTo === 'bat' ? tossWinner : tossWinner === team1 ? team2 : team1
  const batSecond = batFirst === team1 ? team2 : team1

  const inn1 = simulateInnings(batFirst, batSecond, oversCount, players, 0)
  const inn2 = simulateInnings(batSecond, batFirst, oversCount, players, 0)

  if (inn2.runs === inn1.runs) {
    inn2.runs += 1
    if (inn2.batting[0]) inn2.batting[0].runs += 1
    inn2.scoreStr = `${inn2.runs}/${inn2.wickets}`
  }

  const score1 = batFirst === team1 ? inn1.scoreStr : inn2.scoreStr
  const score2 = batFirst === team1 ? inn2.scoreStr : inn1.scoreStr
  const r1 = batFirst === team1 ? inn1.runs : inn2.runs
  const r2 = batFirst === team1 ? inn2.runs : inn1.runs
  const winner = r1 > r2 ? team1 : team2

  const manOfTheMatch = calculateMatchPOTM({
    batting: inn1.batting,
    bowling: inn1.bowling,
    batting2: inn2.batting,
    bowling2: inn2.bowling,
    winner,
    playersMeta: players,
  })

  return {
    id: Date.now() + randInt(1, 999),
    team1,
    team2,
    score1,
    score2,
    oversTeam1: String(oversCount),
    oversTeam2: String(oversCount),
    tossWinner,
    electedTo,
    winner,
    manOfTheMatch,
    battingTeam: batFirst,
    bowlingTeam: batSecond,
    battingTeam2: batSecond,
    bowlingTeam2: batFirst,
    batting: inn1.batting,
    bowling: inn1.bowling,
    batting2: inn2.batting,
    bowling2: inn2.bowling,
    result: `${winner} won`,
  }
}

/** Simulate a 5-over playoff match between two teams. */
export function simulateFiveOverMatch(team1, team2) {
  return simulateLeagueMatch(team1, team2, 5)
}

/** Simulate the 4-Innings Grand Final (2 innings per team, Playing 11 rotates in 2nd innings). */
export function simulateGrandFinal4Innings(team1, team2) {
  const players = getPlayers()
  const tossWinner = Math.random() < 0.5 ? team1 : team2
  const electedTo = 'bat'
  const batFirst = tossWinner
  const batSecond = batFirst === team1 ? team2 : team1

  const inn1 = simulateInnings(batFirst, batSecond, 20, players, 0)
  const inn2 = simulateInnings(batSecond, batFirst, 20, players, 0)
  // 2nd innings per team with rotated Playing 11
  const inn3 = simulateInnings(batFirst, batSecond, 20, players, 2)
  const inn4 = simulateInnings(batSecond, batFirst, 20, players, 2)

  const totalFirst = inn1.runs + inn3.runs
  let totalSecond = inn2.runs + inn4.runs
  if (totalSecond === totalFirst) {
    inn4.runs += 2
    if (inn4.batting[0]) inn4.batting[0].runs += 2
    inn4.scoreStr = `${inn4.runs}/${inn4.wickets}`
    totalSecond += 2
  }

  const winner = totalFirst > totalSecond ? batFirst : batSecond
  const runnerUp = winner === team1 ? team2 : team1

  const manOfTheMatch = calculateMatchPOTM({
    batting: inn1.batting,
    bowling: inn1.bowling,
    batting2: inn2.batting,
    bowling2: inn2.bowling,
    batting3: inn3.batting,
    bowling3: inn3.bowling,
    batting4: inn4.batting,
    bowling4: inn4.bowling,
    winner,
    playersMeta: players,
  })

  return {
    id: Date.now() + randInt(1, 999),
    isGrandFinal: true,
    team1: batFirst,
    team2: batSecond,
    score1: `${inn1.scoreStr} & ${inn3.scoreStr} (${totalFirst})`,
    score2: `${inn2.scoreStr} & ${inn4.scoreStr} (${totalSecond})`,
    inn1Score: inn1.scoreStr,
    inn2Score: inn2.scoreStr,
    inn3Score: inn3.scoreStr,
    inn4Score: inn4.scoreStr,
    oversTeam1: '40',
    oversTeam2: '40',
    tossWinner,
    electedTo,
    winner,
    runnerUp,
    manOfTheMatch,
    battingTeam: batFirst,
    bowlingTeam: batSecond,
    battingTeam2: batSecond,
    bowlingTeam2: batFirst,
    battingTeam3: batFirst,
    bowlingTeam3: batSecond,
    battingTeam4: batSecond,
    bowlingTeam4: batFirst,
    batting: inn1.batting,
    bowling: inn1.bowling,
    batting2: inn2.batting,
    bowling2: inn2.bowling,
    batting3: inn3.batting,
    bowling3: inn3.bowling,
    batting4: inn4.batting,
    bowling4: inn4.bowling,
    result: `${winner} won Grand Final (${totalFirst} vs ${totalSecond})`,
  }
}
