import defaultSeasons from '../data/seasonHistory'
import { readStorage } from '../utils/storage'

function HallOfFame() {
  const savedSeasons = readStorage('seasonHistory', [])
  const seasons = [...defaultSeasons, ...savedSeasons]

  const titles = {}
  seasons.forEach((s) => {
    if (!s.champion) return
    titles[s.champion] = (titles[s.champion] || 0) + 1
  })
  const mostTitles = Object.entries(titles).sort((a, b) => b[1] - a[1])[0]

  const captains = {}
  seasons.forEach((s) => {
    if (!s.captain) return
    captains[s.captain] = (captains[s.captain] || 0) + 1
  })
  const bestCaptain = Object.entries(captains).sort((a, b) => b[1] - a[1])[0]

  const potmAwards = {}
  seasons.forEach((s) => {
    if (!s.potm) return
    potmAwards[s.potm] = (potmAwards[s.potm] || 0) + 1
  })
  const mostPotm = Object.entries(potmAwards).sort((a, b) => b[1] - a[1])[0]

  const finals = {}
  seasons.forEach((s) => {
    if (s.champion) finals[s.champion] = (finals[s.champion] || 0) + 1
    if (s.runnerUp) finals[s.runnerUp] = (finals[s.runnerUp] || 0) + 1
  })
  const mostFinals = Object.entries(finals).sort((a, b) => b[1] - a[1])[0]

  const highestOrange = [...seasons].sort(
    (a, b) => (b.orangeCapRuns || 0) - (a.orangeCapRuns || 0)
  )[0]

  const highestPurple = [...seasons].sort(
    (a, b) => (b.purpleCapWickets || 0) - (a.purpleCapWickets || 0)
  )[0]

  return (
    <div className="hof-page">
      <h1>🏆 Hall Of Fame</h1>

      <div className="hof-grid">
        <div className="hof-card">
          <h2>🏆 Most Titles</h2>
          <p className="hero-metric">
            {mostTitles?.[0]} - {mostTitles?.[1]} Titles
          </p>
        </div>

        <div className="hof-card">
          <h2>👑 Most Successful Captain</h2>
          <p className="hero-metric">
            {bestCaptain?.[0]} - {bestCaptain?.[1]} Titles
          </p>
        </div>

        <div className="hof-card">
          <h2>⭐ Most POTM Awards</h2>
          <p className="hero-metric">
            {mostPotm?.[0]} - {mostPotm?.[1]} Awards
          </p>
        </div>

        <div className="hof-card">
          <h2>🥈 Most Finals Appearances</h2>
          <p className="hero-metric">
            {mostFinals?.[0]} - {mostFinals?.[1]} Finals
          </p>
        </div>

        <div className="hof-card">
          <h2>🏏 Highest Orange Cap</h2>
          <p>{highestOrange?.orangeCap}</p>
          <p className="hero-metric">{highestOrange?.orangeCapRuns} Runs</p>
        </div>

        <div className="hof-card">
          <h2>🎯 Highest Purple Cap</h2>
          <p>{highestPurple?.purpleCap}</p>
          <p className="hero-metric">{highestPurple?.purpleCapWickets} Wickets</p>
        </div>
      </div>
    </div>
  )
}

export default HallOfFame
