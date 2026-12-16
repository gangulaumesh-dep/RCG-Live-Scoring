import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import MatchDirector from '../components/MatchDirector'
import { simulateGrandFinal4Innings, simulateLeagueMatch } from '../utils/matchSimulator'
import { analyzeScorebookImage, parseScorebookText } from '../utils/scorebookAnalyzer'
import { getPlayers, getTeams, readStorage, writeStorage } from '../utils/storage'
import {
  calculateMatchPOTM,
  recalculatePlayerStats,
  saveOrReplaceSimulatedMatch,
  updatePlayerStats,
} from '../utils/updatePlayerStats'

const emptyBatsman = () => ({
  player: '',
  runs: '',
  balls: '',
  notOut: false,
})

const emptyBowler = () => ({
  player: '',
  overs: '',
  runs: '',
  wickets: '',
})

function inferTeamFromInnings(innings, players) {
  const firstPlayer = innings?.find((item) => item?.player)?.player
  if (!firstPlayer) return ''
  return players.find((p) => p.name === firstPlayer)?.team || ''
}

function BattingInputs({ label, team, setTeam, rows, setRows, teams, players }) {
  const updateField = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    )
  }

  return (
    <div className="record-card scorecard-entry">
      <div className="entry-header">
        <h2>🏏 {label} Batting Scorecard</h2>
        <select value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">Select Batting Team</option>
          {teams.map((t) => (
            <option key={t.id} value={t.shortName}>
              {t.shortName} - {t.name}
            </option>
          ))}
        </select>
      </div>

      {rows.map((batsman, index) => {
        const r = Number(batsman.runs) || 0
        const b = Number(batsman.balls) || 0
        const sr = b > 0 ? ((r / b) * 100).toFixed(1) : '0.0'

        return (
          <div key={index} className="entry-row">
            <select
              value={batsman.player}
              onChange={(e) => updateField(index, 'player', e.target.value)}
            >
              <option value="">Select Batsman</option>
              {players
                .filter((player) => player.team === team)
                .map((player) => (
                  <option key={player.id} value={player.name}>
                    {player.name} ({player.role})
                  </option>
                ))}
            </select>

            <input
              type="number"
              min="0"
              placeholder="Runs"
              value={batsman.runs}
              onChange={(e) => updateField(index, 'runs', e.target.value)}
            />

            <input
              type="number"
              min="0"
              placeholder="Balls"
              value={batsman.balls}
              onChange={(e) => updateField(index, 'balls', e.target.value)}
            />

            <label className="not-out-label">
              <input
                type="checkbox"
                checked={Boolean(batsman.notOut)}
                onChange={(e) => updateField(index, 'notOut', e.target.checked)}
              />
              Not Out (*)
            </label>

            <span className="live-calc-tag">SR {sr}</span>
          </div>
        )
      })}

      <button
        type="button"
        onClick={() => setRows((prev) => [...prev, emptyBatsman()])}
      >
        + Add Batsman
      </button>
    </div>
  )
}

function BowlingInputs({ label, team, setTeam, rows, setRows, teams, players }) {
  const updateField = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    )
  }

  return (
    <div className="record-card scorecard-entry">
      <div className="entry-header">
        <h2>🎯 {label} Bowling Scorecard</h2>
        <select value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">Select Bowling Team</option>
          {teams.map((t) => (
            <option key={t.id} value={t.shortName}>
              {t.shortName} - {t.name}
            </option>
          ))}
        </select>
      </div>

      {rows.map((bowler, index) => {
        const ov = Number(bowler.overs) || 0
        const rc = Number(bowler.runs) || 0
        const econ = ov > 0 ? (rc / ov).toFixed(2) : '0.00'

        return (
          <div key={index} className="entry-row">
            <select
              value={bowler.player}
              onChange={(e) => updateField(index, 'player', e.target.value)}
            >
              <option value="">Select Bowler</option>
              {players
                .filter((player) => player.team === team)
                .map((player) => (
                  <option key={player.id} value={player.name}>
                    {player.name} ({player.role})
                  </option>
                ))}
            </select>

            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="Overs"
              value={bowler.overs}
              onChange={(e) => updateField(index, 'overs', e.target.value)}
            />

            <input
              type="number"
              min="0"
              placeholder="Runs"
              value={bowler.runs}
              onChange={(e) => updateField(index, 'runs', e.target.value)}
            />

            <input
              type="number"
              min="0"
              step="1"
              placeholder="Wickets"
              value={bowler.wickets}
              onChange={(e) =>
                updateField(
                  index,
                  'wickets',
                  e.target.value === '' ? '' : Math.max(0, Number(e.target.value))
                )
              }
            />

            <span className="live-calc-tag">Econ {econ}</span>
          </div>
        )
      })}

      <button
        type="button"
        onClick={() => setRows((prev) => [...prev, emptyBowler()])}
      >
        + Add Bowler
      </button>
    </div>
  )
}

function AddMatch() {
  const navigate = useNavigate()
  const teams = getTeams()
  const players = getPlayers()

  const [editMatch, setEditMatch] = useState(() => readStorage('editMatch', null))
  const [finalSetup] = useState(() => readStorage('finalSetup', null))
  const [playoffSetup] = useState(() => readStorage('playoffMatchSetup', null))
  const [entryMode, setEntryMode] = useState(() =>
    editMatch || finalSetup ? 'manual' : playoffSetup ? 'director' : 'director'
  )
  const [lastQuickSimId, setLastQuickSimId] = useState(null)

  const initialIsFinal = Boolean(editMatch?.isGrandFinal || finalSetup?.isGrandFinal)
  const [matchFormat, setMatchFormat] = useState(initialIsFinal ? 'final-4inn' : '5')
  const isGrandFinal = matchFormat === 'final-4inn'

  const [team1, setTeam1] = useState(
    () => editMatch?.team1 || finalSetup?.team1 || ''
  )
  const [team2, setTeam2] = useState(
    () => editMatch?.team2 || finalSetup?.team2 || ''
  )
  const [score1, setScore1] = useState(() => editMatch?.score1 || '')
  const [score2, setScore2] = useState(() => editMatch?.score2 || '')
  const [score3, setScore3] = useState(() => editMatch?.inn3Score || '')
  const [score4, setScore4] = useState(() => editMatch?.inn4Score || '')
  const [oversTeam1, setOversTeam1] = useState(
    () => editMatch?.oversTeam1 ?? editMatch?.overs1 ?? (initialIsFinal ? '20' : '5')
  )
  const [oversTeam2, setOversTeam2] = useState(
    () => editMatch?.oversTeam2 ?? editMatch?.overs2 ?? (initialIsFinal ? '20' : '5')
  )
  const [tossWinner, setTossWinner] = useState(() => editMatch?.tossWinner || '')
  const [electedTo, setElectedTo] = useState(() => editMatch?.electedTo || '')
  const [winner, setWinner] = useState(() => editMatch?.winner || '')
  const [manualPotm, setManualPotm] = useState(() => editMatch?.manOfTheMatch || '')

  const [battingTeam, setBattingTeam] = useState(
    () =>
      editMatch?.battingTeam ||
      inferTeamFromInnings(editMatch?.batting, players) ||
      finalSetup?.team1 ||
      ''
  )
  const [bowlingTeam, setBowlingTeam] = useState(
    () =>
      editMatch?.bowlingTeam ||
      inferTeamFromInnings(editMatch?.bowling, players) ||
      finalSetup?.team2 ||
      ''
  )
  const [battingTeam2, setBattingTeam2] = useState(
    () =>
      editMatch?.battingTeam2 ||
      inferTeamFromInnings(editMatch?.batting2, players) ||
      finalSetup?.team2 ||
      ''
  )
  const [bowlingTeam2, setBowlingTeam2] = useState(
    () =>
      editMatch?.bowlingTeam2 ||
      inferTeamFromInnings(editMatch?.bowling2, players) ||
      finalSetup?.team1 ||
      ''
  )
  const [battingTeam3, setBattingTeam3] = useState(
    () => editMatch?.battingTeam3 || finalSetup?.team1 || ''
  )
  const [bowlingTeam3, setBowlingTeam3] = useState(
    () => editMatch?.bowlingTeam3 || finalSetup?.team2 || ''
  )
  const [battingTeam4, setBattingTeam4] = useState(
    () => editMatch?.battingTeam4 || finalSetup?.team2 || ''
  )
  const [bowlingTeam4, setBowlingTeam4] = useState(
    () => editMatch?.bowlingTeam4 || finalSetup?.team1 || ''
  )

  const [batting, setBatting] = useState(() =>
    editMatch?.batting?.length ? editMatch.batting : [emptyBatsman()]
  )
  const [bowling, setBowling] = useState(() =>
    editMatch?.bowling?.length ? editMatch.bowling : [emptyBowler()]
  )
  const [batting2, setBatting2] = useState(() =>
    editMatch?.batting2?.length ? editMatch.batting2 : [emptyBatsman()]
  )
  const [bowling2, setBowling2] = useState(() =>
    editMatch?.bowling2?.length ? editMatch.bowling2 : [emptyBowler()]
  )
  const [batting3, setBatting3] = useState(() =>
    editMatch?.batting3?.length ? editMatch.batting3 : [emptyBatsman()]
  )
  const [bowling3, setBowling3] = useState(() =>
    editMatch?.bowling3?.length ? editMatch.bowling3 : [emptyBowler()]
  )
  const [batting4, setBatting4] = useState(() =>
    editMatch?.batting4?.length ? editMatch.batting4 : [emptyBatsman()]
  )
  const [bowling4, setBowling4] = useState(() =>
    editMatch?.bowling4?.length ? editMatch.bowling4 : [emptyBowler()]
  )

  // Scorebook Image Analysis & Manual Confirmation state
  const [previewUrl, setPreviewUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('geminiApiKey') || '')
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisStatus, setAnalysisStatus] = useState('')
  const [rawOcrText, setRawOcrText] = useState('')
  const [extractedDrafts, setExtractedDrafts] = useState([])
  const [selectedDraftIdx, setSelectedDraftIdx] = useState('0')

  const autoPotm = useMemo(
    () =>
      calculateMatchPOTM({
        batting,
        bowling,
        batting2,
        bowling2,
        batting3: isGrandFinal ? batting3 : [],
        bowling3: isGrandFinal ? bowling3 : [],
        batting4: isGrandFinal ? batting4 : [],
        bowling4: isGrandFinal ? bowling4 : [],
        winner,
        playersMeta: players,
      }),
    [batting, bowling, batting2, bowling2, batting3, bowling3, batting4, bowling4, isGrandFinal, winner, players]
  )

  const manOfTheMatch = manualPotm || autoPotm

  const matchTeams =
    team1 && team2
      ? teams.filter((t) => t.shortName === team1 || t.shortName === team2)
      : teams

  const syncInningsFromToss = (t1, t2, toss, choice) => {
    if (!t1 || !t2 || !toss || !choice) return
    const other = toss === t1 ? t2 : t1
    if (choice === 'bat') {
      setBattingTeam(toss)
      setBowlingTeam(other)
      setBattingTeam2(other)
      setBowlingTeam2(toss)
      setBattingTeam3(toss)
      setBowlingTeam3(other)
      setBattingTeam4(other)
      setBowlingTeam4(toss)
    } else {
      setBattingTeam(other)
      setBowlingTeam(toss)
      setBattingTeam2(toss)
      setBowlingTeam2(other)
      setBattingTeam3(other)
      setBowlingTeam3(toss)
      setBattingTeam4(toss)
      setBowlingTeam4(other)
    }
  }

  const handleFormatChange = (val) => {
    setMatchFormat(val)
    if (val === 'final-4inn') {
      setOversTeam1('20')
      setOversTeam2('20')
    } else if (val !== 'custom') {
      setOversTeam1(val)
      setOversTeam2(val)
    }
  }

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setExtractedDrafts([])
    setAnalysisStatus('Photo ready. Click "Analyze Photo" to extract scorecards for manual review.')
  }

  const handleAnalyzePhoto = async () => {
    if (!selectedFile) {
      alert('Please upload a scorebook photo first.')
      return
    }
    if (geminiKey.trim()) {
      localStorage.setItem('geminiApiKey', geminiKey.trim())
    }
    setAnalyzing(true)
    setAnalysisStatus('Analyzing scorebook image...')
    try {
      const result = await analyzeScorebookImage(selectedFile, geminiKey)
      setRawOcrText(result.rawText || '')
      setExtractedDrafts(result.matches || [])
      setSelectedDraftIdx('0')
      if (result.matches?.length > 0) {
        setAnalysisStatus(
          `${result.engine}: Extracted ${result.matches.length} match(es). Select one below, load into the form, review manually, and confirm Save.`
        )
      } else {
        setAnalysisStatus(
          `${result.engine} finished, but could not auto-detect matches. You can edit the OCR text below and click "Parse Text", or fill manually.`
        )
      }
    } catch (err) {
      setAnalysisStatus(`Analysis error: ${err.message}`)
    } finally {
      setAnalyzing(false)
    }
  }

  const handleParseRawText = () => {
    const drafts = parseScorebookText(rawOcrText, teams, players)
    setExtractedDrafts(drafts)
    setSelectedDraftIdx('0')
    setAnalysisStatus(
      drafts.length > 0
        ? `Parsed ${drafts.length} match(es) from text. Click "Load Selected Draft for Review".`
        : 'No matches parsed from text. Check format e.g. "RES vs RKS", "55/2", "Head = 32/14".'
    )
  }

  const loadDraftIntoForm = () => {
    const draft = extractedDrafts[Number(selectedDraftIdx)]
    if (!draft) return
    setTeam1(draft.team1 || '')
    setTeam2(draft.team2 || '')
    setScore1(draft.score1 || '')
    setScore2(draft.score2 || '')
    setOversTeam1(draft.oversTeam1 || '5')
    setOversTeam2(draft.oversTeam2 || '5')
    setTossWinner(draft.tossWinner || '')
    setElectedTo(draft.electedTo || '')
    setWinner(draft.winner || '')
    setBattingTeam(draft.battingTeam || draft.team1 || '')
    setBowlingTeam(draft.bowlingTeam || draft.team2 || '')
    setBattingTeam2(draft.battingTeam2 || draft.team2 || '')
    setBowlingTeam2(draft.bowlingTeam2 || draft.team1 || '')
    setBatting(draft.batting?.length ? draft.batting : [emptyBatsman()])
    setBowling(draft.bowling?.length ? draft.bowling : [emptyBowler()])
    setBatting2(draft.batting2?.length ? draft.batting2 : [emptyBatsman()])
    setBowling2(draft.bowling2?.length ? draft.bowling2 : [emptyBowler()])
    setManualPotm('')
    setAnalysisStatus('Draft loaded into form below! Please review all players/scores manually and click Save Match to confirm.')
  }

  const resetForm = () => {
    setEditMatch(null)
    setMatchFormat('5')
    setTeam1('')
    setTeam2('')
    setScore1('')
    setScore2('')
    setScore3('')
    setScore4('')
    setOversTeam1('5')
    setOversTeam2('5')
    setTossWinner('')
    setElectedTo('')
    setWinner('')
    setManualPotm('')
    setBattingTeam('')
    setBowlingTeam('')
    setBattingTeam2('')
    setBowlingTeam2('')
    setBattingTeam3('')
    setBowlingTeam3('')
    setBattingTeam4('')
    setBowlingTeam4('')
    setBatting([emptyBatsman()])
    setBowling([emptyBowler()])
    setBatting2([emptyBatsman()])
    setBowling2([emptyBowler()])
    setBatting3([emptyBatsman()])
    setBowling3([emptyBowler()])
    setBatting4([emptyBatsman()])
    setBowling4([emptyBowler()])
  }

  const handleSimulateIntoForm = (saveImmediately = false) => {
    if (!team1 || !team2) {
      alert('Please select both Team 1 and Team 2 first.')
      return
    }
    if (team1 === team2) {
      alert('Team 1 and Team 2 must be different.')
      return
    }

    const sim = isGrandFinal
      ? simulateGrandFinal4Innings(team1, team2)
      : simulateLeagueMatch(team1, team2, Number(oversTeam1) || 5)

    if (saveImmediately) {
      const matchObj = {
        ...sim,
        isPlayoff: Boolean(isGrandFinal && finalSetup),
      }
      saveOrReplaceSimulatedMatch(matchObj, lastQuickSimId)
      setLastQuickSimId(matchObj.id)

      if (isGrandFinal && finalSetup) {
        const runnerUp = matchObj.winner === team1 ? team2 : team1
        const playoffs = readStorage('playoffs', {})
        writeStorage('playoffs', { ...playoffs, champion: matchObj.winner })
        writeStorage('seasonResult', { champion: matchObj.winner, runnerUp })
        localStorage.removeItem('finalSetup')
      }

      alert(
        `Simulated & Saved: ${matchObj.team1} ${matchObj.score1} vs ${matchObj.team2} ${matchObj.score2} — ${matchObj.result} (POTM: ${matchObj.manOfTheMatch})`
      )
      return
    }

    setScore1(isGrandFinal ? sim.inn1Score : sim.score1)
    setScore2(isGrandFinal ? sim.inn2Score : sim.score2)
    if (isGrandFinal) {
      setScore3(sim.inn3Score || '')
      setScore4(sim.inn4Score || '')
    }
    setOversTeam1(sim.oversTeam1)
    setOversTeam2(sim.oversTeam2)
    setTossWinner(sim.tossWinner)
    setElectedTo(sim.electedTo)
    setWinner(sim.winner)
    setManualPotm('')
    setBattingTeam(sim.battingTeam)
    setBowlingTeam(sim.bowlingTeam)
    setBattingTeam2(sim.battingTeam2)
    setBowlingTeam2(sim.bowlingTeam2)
    setBatting(sim.batting?.length ? sim.batting : [emptyBatsman()])
    setBowling(sim.bowling?.length ? sim.bowling : [emptyBowler()])
    setBatting2(sim.batting2?.length ? sim.batting2 : [emptyBatsman()])
    setBowling2(sim.bowling2?.length ? sim.bowling2 : [emptyBowler()])
    if (isGrandFinal) {
      setBattingTeam3(sim.battingTeam3 || '')
      setBowlingTeam3(sim.bowlingTeam3 || '')
      setBattingTeam4(sim.battingTeam4 || '')
      setBowlingTeam4(sim.bowlingTeam4 || '')
      setBatting3(sim.batting3?.length ? sim.batting3 : [emptyBatsman()])
      setBowling3(sim.bowling3?.length ? sim.bowling3 : [emptyBowler()])
      setBatting4(sim.batting4?.length ? sim.batting4 : [emptyBatsman()])
      setBowling4(sim.bowling4?.length ? sim.bowling4 : [emptyBowler()])
    }
  }

  const normalizeBatting = (list) =>
    list
      .filter((p) => p.player)
      .map((player) => ({
        player: player.player,
        runs: Number(player.runs) || 0,
        balls: Number(player.balls) || 0,
        notOut: Boolean(player.notOut),
      }))

  const normalizeBowling = (list) =>
    list
      .filter((p) => p.player)
      .map((player) => ({
        player: player.player,
        overs: Number(player.overs) || 0,
        runs: Number(player.runs) || 0,
        wickets: Number(player.wickets) || 0,
      }))

  const handleSave = () => {
    if (!team1 || !team2) {
      alert('Please select both Team 1 and Team 2.')
      return
    }
    if (team1 === team2) {
      alert('Team 1 and Team 2 must be different.')
      return
    }
    if (!winner) {
      alert('Please select the Winner.')
      return
    }

    const total1 = isGrandFinal
      ? (Number.parseInt(score1, 10) || 0) + (Number.parseInt(score3, 10) || 0)
      : null
    const total2 = isGrandFinal
      ? (Number.parseInt(score2, 10) || 0) + (Number.parseInt(score4, 10) || 0)
      : null

    const newMatch = {
      id: editMatch ? editMatch.id : Date.now(),
      isGrandFinal,
      isPlayoff: Boolean(editMatch?.isPlayoff || (isGrandFinal && finalSetup)),
      team1,
      team2,
      score1: isGrandFinal ? `${score1 || '0/0'} & ${score3 || '0/0'} (${total1})` : score1,
      score2: isGrandFinal ? `${score2 || '0/0'} & ${score4 || '0/0'} (${total2})` : score2,
      inn1Score: score1,
      inn2Score: score2,
      inn3Score: score3,
      inn4Score: score4,
      oversTeam1,
      oversTeam2,
      tossWinner,
      electedTo,
      winner,
      manOfTheMatch,
      battingTeam,
      bowlingTeam,
      battingTeam2,
      bowlingTeam2,
      ...(isGrandFinal
        ? {
            battingTeam3,
            bowlingTeam3,
            battingTeam4,
            bowlingTeam4,
          }
        : {}),
      batting: normalizeBatting(batting),
      bowling: normalizeBowling(bowling),
      batting2: normalizeBatting(batting2),
      bowling2: normalizeBowling(bowling2),
      ...(isGrandFinal
        ? {
            batting3: normalizeBatting(batting3),
            bowling3: normalizeBowling(bowling3),
            batting4: normalizeBatting(batting4),
            bowling4: normalizeBowling(bowling4),
          }
        : {}),
      result: isGrandFinal ? `${winner} won Grand Final` : `${winner} won`,
    }

    if (editMatch) {
      const allTimeMatches = readStorage('allTimeMatches', [])
      const updatedAllTime = allTimeMatches.map((match) =>
        match.id === editMatch.id ? newMatch : match
      )
      writeStorage('allTimeMatches', updatedAllTime)
      recalculatePlayerStats(updatedAllTime, 'allTimePlayerStats')

      const seasonMatches = readStorage('matches', [])
      if (seasonMatches.some((match) => match.id === editMatch.id)) {
        const updatedSeason = seasonMatches.map((match) =>
          match.id === editMatch.id ? newMatch : match
        )
        writeStorage('matches', updatedSeason)
        recalculatePlayerStats(updatedSeason, 'seasonPlayerStats')
      }

      localStorage.removeItem('editMatch')
      alert('Match Updated!')
      navigate('/archive')
      return
    }

    const oldMatches = readStorage('matches', [])
    writeStorage('matches', [...oldMatches, newMatch])

    const allTimeMatches = readStorage('allTimeMatches', [])
    writeStorage('allTimeMatches', [...allTimeMatches, newMatch])

    updatePlayerStats(newMatch)
    localStorage.removeItem('editMatch')

    if (isGrandFinal && finalSetup) {
      const runnerUp = winner === team1 ? team2 : team1
      const playoffs = readStorage('playoffs', {})
      writeStorage('playoffs', { ...playoffs, champion: winner })
      writeStorage('seasonResult', { champion: winner, runnerUp })
      localStorage.removeItem('finalSetup')
    }

    alert(isGrandFinal ? 'Grand Final Saved & Champion Declared!' : 'Match Saved!')
    resetForm()
  }

  const matchSquadPlayers =
    team1 || team2
      ? players.filter((p) => p.team === team1 || p.team === team2)
      : players
  const otherPlayers =
    team1 || team2
      ? players.filter((p) => p.team !== team1 && p.team !== team2)
      : []

  return (
    <div className="add-match-page">
      <h1>
        {editMatch
          ? '✏️ Edit Match'
          : isGrandFinal
            ? '🏆 Grand Final (4-Innings Match)'
            : '⚡ Live Match Center'}
      </h1>

      {!editMatch && (
        <div className="rcg-filter-bar centered">
          <button
            type="button"
            className={`intent-btn ${entryMode === 'director' ? 'active-intent' : ''}`}
            onClick={() => setEntryMode('director')}
          >
            🎮 Match Director (Ball-by-Ball)
          </button>
          <button
            type="button"
            className={`intent-btn ${entryMode === 'manual' ? 'active-intent' : ''}`}
            onClick={() => setEntryMode('manual')}
          >
            ✍️ Manual Entry / Quick Sim
          </button>
          <button
            type="button"
            className={`intent-btn ${entryMode === 'scanner' ? 'active-intent' : ''}`}
            onClick={() => setEntryMode('scanner')}
          >
            📸 Scorebook Photo Scan
          </button>
        </div>
      )}

      {entryMode === 'director' && !editMatch && (
        <MatchDirector initialConfig={playoffSetup} />
      )}

      {(entryMode === 'scanner' || (entryMode === 'manual' && !editMatch && previewUrl)) && (
      /* Scorebook Image Analyzer + Manual Review Panel */
      <div className="record-card">
        <h2>📸 Scorebook Photo Analysis &amp; Manual Confirmation</h2>
        <p className="page-subtitle">
          Upload a handwritten scorebook photo (like your notebook), analyze it with AI Vision or Offline Browser OCR, then review &amp; confirm every field manually below before saving.
        </p>

        <div className="rcg-filter-bar">
          <input type="file" accept="image/*" onChange={handleImageUpload} />

          <input
            type="password"
            placeholder="Optional Gemini API Key (for best handwriting accuracy)"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            style={{ minWidth: 280 }}
          />

          <button type="button" onClick={handleAnalyzePhoto} disabled={analyzing || !selectedFile}>
            {analyzing ? '⏳ Analyzing...' : '🔍 Analyze Photo'}
          </button>
        </div>

        {analysisStatus && <p className="live-calc-tag">{analysisStatus}</p>}

        {previewUrl && (
          <div className="scanner-preview-grid">
            <div>
              <h3>Uploaded Scorebook Preview</h3>
              <img
                src={previewUrl}
                alt="Scorebook preview"
                style={{ maxWidth: '100%', maxHeight: 420, borderRadius: 12, border: '1px solid #334155' }}
              />
            </div>

            <div>
              <h3>Extracted Text / Quick Paste</h3>
              <textarea
                rows={10}
                placeholder={'Paste or fix OCR text here, e.g.:\nLMS vs RFS\nGuptill = 45/16\n69/2\nFinch = 31/17\n58/2'}
                value={rawOcrText}
                onChange={(e) => setRawOcrText(e.target.value)}
                style={{ width: '100%', padding: 10, borderRadius: 10, background: '#0f172a', color: '#f8fafc', border: '1px solid #334155' }}
              />
              <div className="rcg-filter-bar">
                <button type="button" onClick={handleParseRawText} disabled={!rawOcrText.trim()}>
                  🧩 Parse Text
                </button>

                {extractedDrafts.length > 0 && (
                  <>
                    <select
                      value={selectedDraftIdx}
                      onChange={(e) => setSelectedDraftIdx(e.target.value)}
                    >
                      {extractedDrafts.map((d, idx) => (
                        <option key={idx} value={idx}>
                          Match {idx + 1}: {d.team1 || '?'} vs {d.team2 || '?'} ({d.score1 || '-'} / {d.score2 || '-'})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        loadDraftIntoForm()
                        setEntryMode('manual')
                      }}
                    >
                      ✅ Load Draft for Manual Review
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {entryMode !== 'director' && (
      <>
      {/* Match Setup */}
      <div className="record-card" style={{ marginTop: 16 }}>
        <div className="entry-header">
          <h2>📋 Match Setup</h2>
          <div className="rcg-filter-bar" style={{ marginBottom: 0 }}>
            <button
              type="button"
              onClick={() => handleSimulateIntoForm(false)}
              disabled={!team1 || !team2 || team1 === team2}
            >
              🎲 Simulate Match (Preview &amp; Edit)
            </button>
            {!editMatch && (
              <>
                <button
                  type="button"
                  onClick={() => handleSimulateIntoForm(true)}
                  disabled={!team1 || !team2 || team1 === team2}
                >
                  {lastQuickSimId ? '🔄 Re-Simulate & Replace' : '⚡ Quick Simulate & Save'}
                </button>
                {lastQuickSimId && (
                  <button type="button" onClick={() => setLastQuickSimId(null)}>
                    ➕ Next Match
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <div className="match-setup-grid">
          <div>
            <h3>Match Format</h3>
            <select
              value={matchFormat}
              onChange={(e) => handleFormatChange(e.target.value)}
            >
              <option value="5">5 Overs (RCG League)</option>
              <option value="10">10 Overs (T10)</option>
              <option value="20">20 Overs (T20)</option>
              <option value="final-4inn">Grand Final (4 Innings / 2 per Team)</option>
              <option value="custom">Custom Overs</option>
            </select>
          </div>

          <div>
            <h3>Team 1</h3>
            <select
              value={team1}
              onChange={(e) => {
                const val = e.target.value
                setTeam1(val)
                setLastQuickSimId(null)
                syncInningsFromToss(val, team2, tossWinner, electedTo)
              }}
            >
              <option value="">Select Team 1</option>
              {teams.map((team) => (
                <option key={team.id} value={team.shortName}>
                  {team.shortName} - {team.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3>Team 2</h3>
            <select
              value={team2}
              onChange={(e) => {
                const val = e.target.value
                setTeam2(val)
                setLastQuickSimId(null)
                syncInningsFromToss(team1, val, tossWinner, electedTo)
              }}
            >
              <option value="">Select Team 2</option>
              {teams.map((team) => (
                <option key={team.id} value={team.shortName}>
                  {team.shortName} - {team.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3>Toss Winner</h3>
            <select
              value={tossWinner}
              onChange={(e) => {
                const val = e.target.value
                setTossWinner(val)
                syncInningsFromToss(team1, team2, val, electedTo)
              }}
            >
              <option value="">Select Toss Winner</option>
              {matchTeams.map((team) => (
                <option key={team.id} value={team.shortName}>
                  {team.shortName} - {team.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3>Elected To</h3>
            <select
              value={electedTo}
              onChange={(e) => {
                const val = e.target.value
                setElectedTo(val)
                syncInningsFromToss(team1, team2, tossWinner, val)
              }}
            >
              <option value="">Select Option</option>
              <option value="bat">Bat</option>
              <option value="bowl">Bowl</option>
            </select>
          </div>

          <div>
            <h3>{isGrandFinal ? `Innings 1 (${team1 || 'Team 1'})` : `Score 1 (${team1 || 'Team 1'})`}</h3>
            <input
              type="text"
              placeholder="e.g. 64/2"
              value={score1}
              onChange={(e) => setScore1(e.target.value)}
            />
          </div>

          <div>
            <h3>Overs 1</h3>
            <input
              type="text"
              placeholder="5"
              value={oversTeam1}
              onChange={(e) => setOversTeam1(e.target.value)}
            />
          </div>

          <div>
            <h3>{isGrandFinal ? `Innings 2 (${team2 || 'Team 2'})` : `Score 2 (${team2 || 'Team 2'})`}</h3>
            <input
              type="text"
              placeholder="e.g. 58/4"
              value={score2}
              onChange={(e) => setScore2(e.target.value)}
            />
          </div>

          <div>
            <h3>Overs 2</h3>
            <input
              type="text"
              placeholder="5"
              value={oversTeam2}
              onChange={(e) => setOversTeam2(e.target.value)}
            />
          </div>

          {isGrandFinal && (
            <>
              <div>
                <h3>Innings 3 ({team1 || 'Team 1'} 2nd Inn)</h3>
                <input
                  type="text"
                  placeholder="e.g. 234/10"
                  value={score3}
                  onChange={(e) => setScore3(e.target.value)}
                />
              </div>
              <div>
                <h3>Innings 4 ({team2 || 'Team 2'} 2nd Inn)</h3>
                <input
                  type="text"
                  placeholder="e.g. 210/8"
                  value={score4}
                  onChange={(e) => setScore4(e.target.value)}
                />
              </div>
            </>
          )}

          <div>
            <h3>Winner</h3>
            <select value={winner} onChange={(e) => setWinner(e.target.value)}>
              <option value="">Select Winner</option>
              {matchTeams.map((team) => (
                <option key={team.id} value={team.shortName}>
                  {team.shortName} - {team.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3>
              Man of the Match {autoPotm ? `(Auto: ${autoPotm})` : ''}
            </h3>
            <select
              value={manOfTheMatch}
              onChange={(e) => setManualPotm(e.target.value)}
            >
              <option value="">Select Player of the Match</option>
              <optgroup label="Match Squad Players">
                {matchSquadPlayers.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.team})
                  </option>
                ))}
              </optgroup>
              {otherPlayers.length > 0 && (
                <optgroup label="Other League Players">
                  {otherPlayers.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name} ({p.team})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>
      </div>

      <BattingInputs
        label="Innings 1"
        team={battingTeam}
        setTeam={setBattingTeam}
        rows={batting}
        setRows={setBatting}
        teams={teams}
        players={players}
      />

      <BowlingInputs
        label="Innings 1"
        team={bowlingTeam}
        setTeam={setBowlingTeam}
        rows={bowling}
        setRows={setBowling}
        teams={teams}
        players={players}
      />

      <BattingInputs
        label="Innings 2"
        team={battingTeam2}
        setTeam={setBattingTeam2}
        rows={batting2}
        setRows={setBatting2}
        teams={teams}
        players={players}
      />

      <BowlingInputs
        label="Innings 2"
        team={bowlingTeam2}
        setTeam={setBowlingTeam2}
        rows={bowling2}
        setRows={setBowling2}
        teams={teams}
        players={players}
      />

      {isGrandFinal && (
        <>
          <hr />
          <h2>🏆 Grand Final — 2nd Innings per Team (New Playing 11 Allowed)</h2>

          <BattingInputs
            label="Innings 3 (Team 1 · 2nd Inn)"
            team={battingTeam3}
            setTeam={setBattingTeam3}
            rows={batting3}
            setRows={setBatting3}
            teams={teams}
            players={players}
          />

          <BowlingInputs
            label="Innings 3"
            team={bowlingTeam3}
            setTeam={setBowlingTeam3}
            rows={bowling3}
            setRows={setBowling3}
            teams={teams}
            players={players}
          />

          <BattingInputs
            label="Innings 4 (Team 2 · 2nd Inn)"
            team={battingTeam4}
            setTeam={setBattingTeam4}
            rows={batting4}
            setRows={setBatting4}
            teams={teams}
            players={players}
          />

          <BowlingInputs
            label="Innings 4"
            team={bowlingTeam4}
            setTeam={setBowlingTeam4}
            rows={bowling4}
            setRows={setBowling4}
            teams={teams}
            players={players}
          />
        </>
      )}

      <div className="archive-actions">
        <button type="button" onClick={handleSave}>
          {editMatch ? 'Update Match' : isGrandFinal ? 'Confirm & Save Grand Final' : 'Confirm & Save Match'}
        </button>

        {editMatch && (
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('editMatch')
              resetForm()
            }}
          >
            Cancel Edit
          </button>
        )}
      </div>
      </>
      )}
    </div>
  )
}

export default AddMatch
