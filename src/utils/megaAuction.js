import { getPlayers, getRoleCategory, getTeams, readStorage } from './storage'
import { calculatePlayerRating, getBasePriceCr } from './playerRating'
import { getOverallPlayerStats, getSeasonPlayerStats } from './updatePlayerStats'

export const INITIAL_PURSE_CR = 120
export const RETENTION_SLABS_CR = [18, 14, 11, 18, 14, 4]
export const MIN_SQUAD_SIZE = 15
export const MAX_SQUAD_SIZE = 20

export function getAuctionSetName(player, rating) {
  if (rating >= 90) return 'Marquee (90+)'
  const cat = getRoleCategory(player.role)
  if (cat === 'Batsman') return 'Batsmen'
  if (cat === 'Wicketkeeper') return 'Wicketkeepers'
  if (cat === 'All-Rounder') return 'All-Rounders'
  return 'Bowlers'
}

/** Build enriched player list with Season 1+ rating and IPL base price. */
export function buildRatedPlayers() {
  const players = getPlayers()
  const overall = getOverallPlayerStats()
  const season = getSeasonPlayerStats()

  return players.map((p) => {
    const rating = calculatePlayerRating(p, overall[p.name], season[p.name])
    return {
      ...p,
      rating,
      basePrice: getBasePriceCr(rating),
      category: getRoleCategory(p.role),
      set: getAuctionSetName(p, rating),
      careerRuns: overall[p.name]?.runs || 0,
      careerWickets: overall[p.name]?.wickets || 0,
    }
  })
}

/** Create initial Mega Auction state (retention stage) with optional auto-retentions. */
export function createInitialAuctionState(maxRetentions = 6, autoRetain = false) {
  const teams = getTeams()
  const ratedPlayers = buildRatedPlayers()

  const teamStates = {}
  const retainedIds = new Set()

  teams.forEach((team) => {
    const squad = ratedPlayers
      .filter((p) => p.team === team.shortName)
      .sort((a, b) => b.rating - a.rating)

    const retained = autoRetain ? squad.slice(0, maxRetentions) : []
    let spent = 0
    const retainedEntries = retained.map((p, idx) => {
      const price = RETENTION_SLABS_CR[idx] ?? 4
      spent += price
      retainedIds.add(p.id)
      return {
        ...p,
        team: team.shortName,
        price,
        acquiredVia: 'Retained',
      }
    })

    teamStates[team.shortName] = {
      shortName: team.shortName,
      name: team.name,
      captain: team.captain,
      purse: Number((INITIAL_PURSE_CR - spent).toFixed(2)),
      rtmLeft: Math.max(0, maxRetentions - retainedEntries.length),
      squad: retainedEntries,
    }
  })

  const pool = ratedPlayers
    .filter((p) => !retainedIds.has(p.id))
    .map((p) => ({
      ...p,
      prevTeam: p.team,
      status: 'pending',
      soldTo: null,
      soldPrice: 0,
    }))
    .sort((a, b) => b.rating - a.rating)

  return {
    phase: autoRetain ? 'auction' : 'retention',
    maxRetentions,
    teams: teamStates,
    pool,
    currentPlayerId: pool[0]?.id || null,
    currentBid: pool[0]?.basePrice || 0.5,
    currentBidder: '',
    logs: [],
    appliedToSeason: false,
  }
}

export function getNextBidIncrement(currentBid) {
  if (currentBid < 2) return 0.25
  if (currentBid < 5) return 0.5
  return 1.0
}

/** Estimate an AI team's max willingness to pay for a player while protecting minimum squad purse. */
function getAiMaxBid(player, teamState) {
  if (teamState.squad.length >= MAX_SQUAD_SIZE) return 0

  const slotsNeeded = Math.max(0, MIN_SQUAD_SIZE - teamState.squad.length - 1)
  const reservedPurse = slotsNeeded * 0.5
  const maxAffordable = Number((teamState.purse - reservedPurse).toFixed(2))
  if (maxAffordable < player.basePrice) return 0

  // Target valuation based on rating
  let fairValue
  if (player.rating >= 92) fairValue = 16.5
  else if (player.rating >= 88) fairValue = 12.5
  else if (player.rating >= 82) fairValue = 8.5
  else if (player.rating >= 75) fairValue = 5.0
  else if (player.rating >= 68) fairValue = 2.5
  else fairValue = 1.25

  // Role need adjustment
  const countCat = teamState.squad.filter((p) => p.category === player.category).length
  const targetByCat = {
    Batsman: 5,
    Wicketkeeper: 2,
    'All-Rounder': 4,
    Bowler: 5,
  }
  const target = targetByCat[player.category] || 4
  if (countCat < target) fairValue *= 1.28
  else if (countCat >= target + 2) fairValue *= 0.55

  // Small randomness so AI bidding feels organic
  const jitter = 0.85 + Math.random() * 0.35
  return Math.min(maxAffordable, Number((fairValue * jitter).toFixed(2)))
}

/** Run an AI bidding round for a single player (optionally skipping a user-controlled team). */
export function simulateSinglePlayerBidding(player, teamStates, userTeam = '') {
  const candidates = Object.values(teamStates).filter(
    (t) => t.shortName !== userTeam && getAiMaxBid(player, t) >= player.basePrice
  )
  if (candidates.length === 0) {
    return { sold: false, winner: '', price: 0 }
  }

  const maxBids = candidates.map((t) => ({
    team: t.shortName,
    max: getAiMaxBid(player, t),
  }))

  maxBids.sort((a, b) => b.max - a.max)
  const top = maxBids[0]
  const second = maxBids[1]

  let finalPrice = player.basePrice
  if (second) {
    const inc = getNextBidIncrement(second.max)
    finalPrice = Math.min(top.max, Number((second.max + inc).toFixed(2)))
  }
  finalPrice = Math.max(player.basePrice, finalPrice)

  return {
    sold: true,
    winner: top.team,
    price: Number(finalPrice.toFixed(2)),
  }
}

/** Auto-simulate an entire list of pending players (a set or full remaining auction). */
export function simulateBatchAuction(state, targetSet = 'ALL') {
  const nextTeams = {}
  Object.entries(state.teams).forEach(([k, v]) => {
    nextTeams[k] = { ...v, squad: [...v.squad] }
  })

  const newLogs = [...state.logs]
  const nextPool = state.pool.map((p) => {
    if (p.status !== 'pending') return p
    if (targetSet !== 'ALL' && p.set !== targetSet) return p

    const res = simulateSinglePlayerBidding(p, nextTeams, '')
    if (!res.sold) {
      newLogs.unshift(`❌ UNSOLD: ${p.name} (Rating ${p.rating}, Base ₹${p.basePrice} Cr)`)
      return { ...p, status: 'unsold' }
    }

    // Check if previous team wants to use RTM on high-rated player (>= 80)
    let finalWinner = res.winner
    let acquiredVia = 'Auction'
    const prevState = nextTeams[p.prevTeam]
    if (
      prevState &&
      p.prevTeam !== res.winner &&
      prevState.rtmLeft > 0 &&
      p.rating >= 80 &&
      prevState.purse >= res.price &&
      prevState.squad.length < MAX_SQUAD_SIZE
    ) {
      finalWinner = p.prevTeam
      prevState.rtmLeft -= 1
      acquiredVia = 'RTM'
    }

    const winnerState = nextTeams[finalWinner]
    winnerState.purse = Number((winnerState.purse - res.price).toFixed(2))
    winnerState.squad.push({
      ...p,
      team: finalWinner,
      price: res.price,
      acquiredVia,
    })

    newLogs.unshift(
      `${acquiredVia === 'RTM' ? '🃏 RTM' : '🔨 SOLD'}: ${p.name} (${p.role}, ⭐${p.rating}) → ${finalWinner} for ₹${res.price} Cr`
    )

    return {
      ...p,
      status: 'sold',
      soldTo: finalWinner,
      soldPrice: res.price,
    }
  })

  // Ensure every team meets minimum 15 players from unsold pool if needed
  const stillUnsold = nextPool.filter((p) => p.status === 'unsold').sort((a, b) => b.rating - a.rating)
  if (targetSet === 'ALL' && stillUnsold.length > 0) {
    for (const p of stillUnsold) {
      const needy = Object.values(nextTeams)
        .filter((t) => t.squad.length < MIN_SQUAD_SIZE && t.purse >= 0.5)
        .sort((a, b) => a.squad.length - b.squad.length)[0]
      if (!needy) break
      const price = Math.min(p.basePrice, needy.purse)
      needy.purse = Number((needy.purse - price).toFixed(2))
      needy.squad.push({ ...p, team: needy.shortName, price, acquiredVia: 'Accelerated' })
      p.status = 'sold'
      p.soldTo = needy.shortName
      p.soldPrice = price
      newLogs.unshift(`⚡ ACCELERATED: ${p.name} → ${needy.shortName} for ₹${price} Cr`)
    }
  }

  const nextPending = nextPool.find((p) => p.status === 'pending')
  return {
    ...state,
    phase: nextPending ? 'auction' : 'summary',
    teams: nextTeams,
    pool: nextPool,
    currentPlayerId: nextPending?.id || null,
    currentBid: nextPending?.basePrice || 0.5,
    currentBidder: '',
    logs: newLogs.slice(0, 120),
  }
}

export function loadSavedAuction() {
  return readStorage('season14Auction', null)
}
