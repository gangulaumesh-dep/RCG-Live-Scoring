import { getRoleCategory } from './storage'

/**
 * Compute a 45-99 overall player rating from overall career stats + current season form.
 */
export function calculatePlayerRating(player, overallStat = {}, seasonStat = {}) {
  const category = getRoleCategory(player.role)
  const runs = overallStat.runs || 0
  const avg = overallStat.average || 0
  const sr = overallStat.strikeRate || 0
  const wickets = overallStat.wickets || 0
  const econ = overallStat.economy || 0
  const w3 = overallStat.threeWickets || 0
  const w5 = overallStat.fiveWickets || 0
  const f50 = overallStat.fifties || 0
  const f100 = overallStat.hundreds || 0

  const seasonBoost = Math.min(
    6,
    ((seasonStat.runs || 0) / 120) * 2 + ((seasonStat.wickets || 0) / 8) * 2
  )

  let score

  if (category === 'Batsman' || category === 'Wicketkeeper') {
    const runScore = Math.min(28, (runs / 6800) * 28)
    const avgScore = Math.min(10, (avg / 45) * 10)
    const srScore = Math.min(6, (sr / 175) * 6)
    const milestoneScore = Math.min(5, (f50 * 0.06 + f100 * 0.4))
    score = 48 + runScore + avgScore + srScore + milestoneScore + seasonBoost
  } else if (category === 'All-Rounder') {
    const batScore = Math.min(22, (runs / 3500) * 22)
    const bowlScore = Math.min(20, (wickets / 120) * 20)
    const rateScore = Math.min(6, (sr / 160) * 3 + (econ > 0 ? Math.max(0, (10 - econ) * 0.8) : 0))
    score = 48 + batScore + bowlScore + rateScore + seasonBoost
  } else {
    const wktScore = Math.min(28, (wickets / 210) * 28)
    const econScore = econ > 0 ? Math.min(10, Math.max(0, (10.5 - econ) * 2.5)) : 2
    const haulScore = Math.min(8, w3 * 0.3 + w5 * 0.8)
    score = 48 + wktScore + econScore + haulScore + seasonBoost
  }

  return Math.max(45, Math.min(99, Math.round(score)))
}

/** Return rating color tier label & CSS hex color. */
export function getRatingBadgeInfo(rating) {
  if (rating >= 90) return { label: 'Marquee', color: '#fbbf24' }
  if (rating >= 80) return { label: 'Star', color: '#38bdf8' }
  if (rating >= 70) return { label: 'Starter', color: '#34d399' }
  if (rating >= 60) return { label: 'Squad', color: '#a78bfa' }
  return { label: 'Release Risk', color: '#fb7185' }
}

/** Return IPL-style base auction price (in Crores) from player rating. */
export function getBasePriceCr(rating) {
  if (rating >= 90) return 2.0
  if (rating >= 80) return 1.5
  if (rating >= 70) return 1.0
  if (rating >= 60) return 0.75
  return 0.5
}
