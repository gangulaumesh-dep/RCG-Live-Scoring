import { getPlayers, getTeams } from './storage'

/** Fuzzy match a raw player name from a scorebook photo/OCR against league players. */
export function fuzzyMatchPlayerName(rawName, players = getPlayers(), preferredTeam = '') {
  if (!rawName) return ''
  const clean = rawName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const aliases = {
    klr: 'KL Rahul',
    'kl rahul': 'KL Rahul',
    abd: 'AB de Villiers',
    'ab devilliers': 'AB de Villiers',
    sky: 'Suryakumar Yadav',
    dhoni: 'MS Dhoni',
    dholi: 'MS Dhoni',
    kohli: 'Virat Kohli',
    virat: 'Virat Kohli',
    rohit: 'Rohit Sharma',
    bumra: 'Bumrah',
    bumrah: 'Bumrah',
    guptill: 'M. Guptill',
    guptil: 'M. Guptill',
    prabsimran: 'Prabhsimran',
    'p singh': 'Prabhsimran',
    rajat: 'R. Patidar',
    patidar: 'R. Patidar',
    karthik: 'D. Karthik',
    dk: 'D. Karthik',
    finch: 'Finch',
    sai: 'Sai Sudharsan',
    dimuth: 'Dimuth Karunaratne',
    ruther: 'Rutherford',
    rutherford: 'Rutherford',
    parag: 'Riyan Parag',
    yasawi: 'Y. Jaiswal',
    jaiswal: 'Y. Jaiswal',
    jai: 'Y. Jaiswal',
    arya: 'P. Arya',
    sachin: 'Sachin',
    samson: 'Samson',
    head: 'T. Head',
    khawaja: 'Khawaja',
    pooran: 'N. Pooran',
    vaibhav: 'Suryavanshi',
    suryavansi: 'Suryavanshi',
    suryavanshi: 'Suryavanshi',
    allen: 'F. Allen',
    batlur: 'Buttler',
    buttler: 'Buttler',
    umesh: 'Umesh Jadeja',
    'u jadeja': 'Umesh Jadeja',
    uj: 'Umesh Jadeja',
    axar: 'Axar Patel',
    chandra: 'U. Chandra',
    gayel: 'Gayle',
    gayle: 'Gayle',
    klaseen: 'Klaasen',
    klaasen: 'Klaasen',
    hardik: 'Hardik',
    inglis: 'J. Inglis',
    mitchel: 'D. Mitchell',
    mitchell: 'D. Mitchell',
    ruturaj: 'Ruturaj',
    abishek: 'Abhishek',
    abhishek: 'Abhishek',
    reddy: 'N.K. Reddy',
    stokes: 'Ben Stokes',
    brevis: 'Brevis',
    cutting: 'Ben Cutting',
    rashid: 'Rashid Khan',
    iyer: 'S. Iyer',
    shreyas: 'S. Iyer',
    green: 'Cameron Green',
    maxwell: 'Maxwell',
    curran: 'Sam Curran',
    sam: 'Sam Curran',
    amir: 'M. Amir',
    arshdeep: 'Arshdeep',
    dale: 'Dale Steyn',
    johnson: 'Spencer Johnson',
    pant: 'Rishabh',
    raina: 'S. Raina',
    brook: 'Brook',
    bhuvi: 'Bhuvneshwar',
    udc: 'U.D. Chandu',
    afridi: 'S. Afridi',
    siraj: 'M. Siraj',
  }

  if (aliases[clean]) {
    return aliases[clean]
  }

  const pool = preferredTeam
    ? [...players.filter((p) => p.team === preferredTeam), ...players]
    : players

  const exact = pool.find((p) => p.name.toLowerCase().replace(/[^a-z0-9]/g, '') === clean.replace(/\s+/g, ''))
  if (exact) return exact.name

  const partial = pool.find((p) => {
    const pn = p.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim()
    return pn.includes(clean) || clean.includes(pn.split(' ').pop() || '')
  })
  return partial ? partial.name : rawName.trim()
}

/** Parse OCR or pasted scorebook text into structured match draft(s). */
export function parseScorebookText(rawText, teams = getTeams(), players = getPlayers()) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const teamCodes = teams.map((t) => t.shortName)
  const teamRegex = new RegExp(`\\b(${teamCodes.join('|')})\\b\\s*(?:vs|v|VS)\\s*\\b(${teamCodes.join('|')})\\b`, 'i')

  const matches = []
  let current = null

  const startNewMatch = (t1 = '', t2 = '') => {
    if (current && (current.team1 || current.batting.length > 0)) {
      matches.push(current)
    }
    current = {
      team1: t1.toUpperCase(),
      team2: t2.toUpperCase(),
      score1: '',
      score2: '',
      oversTeam1: '5',
      oversTeam2: '5',
      tossWinner: '',
      electedTo: '',
      winner: '',
      battingTeam: t1.toUpperCase(),
      bowlingTeam: t2.toUpperCase(),
      battingTeam2: t2.toUpperCase(),
      bowlingTeam2: t1.toUpperCase(),
      batting: [],
      bowling: [],
      batting2: [],
      bowling2: [],
    }
  }

  startNewMatch()
  let inningsIndex = 1

  for (const line of lines) {
    const tm = line.match(teamRegex)
    if (tm) {
      if (current.team1 || current.batting.length > 0) {
        startNewMatch(tm[1], tm[2])
      } else {
        current.team1 = tm[1].toUpperCase()
        current.team2 = tm[2].toUpperCase()
        current.battingTeam = current.team1
        current.bowlingTeam = current.team2
        current.battingTeam2 = current.team2
        current.bowlingTeam2 = current.team1
      }
      inningsIndex = 1
      continue
    }

    // Match boxed total like 55/2 or 69/2 or 262/10 (standalone on line)
    const totalMatch = line.match(/^(\d{1,3}\/\d{1,2})$/)
    if (totalMatch) {
      if (!current.score1) {
        current.score1 = totalMatch[1]
        inningsIndex = 2
      } else if (!current.score2) {
        current.score2 = totalMatch[1]
      }
      continue
    }

    // Match batting line like "Guptill :- ... = 45/16" or "Head = 50/15" or "T. Head 32*(14)"
    const batLine = line.match(/^([A-Za-z.\s]{2,25})[:\-=\s]+.*?(\d{1,3}\*?)\s*[/(\s]+(\d{1,3})\)?/)
    if (batLine) {
      const targetTeam = inningsIndex === 1 ? current.battingTeam : current.battingTeam2
      const playerName = fuzzyMatchPlayerName(batLine[1], players, targetTeam)
      const notOut = batLine[2].includes('*')
      const runs = Number.parseInt(batLine[2], 10) || 0
      const balls = Number.parseInt(batLine[3], 10) || 0
      const row = { player: playerName, runs, balls, notOut }
      if (inningsIndex === 1) current.batting.push(row)
      else current.batting2.push(row)
      continue
    }

    // Match bowler wicket summary like "Sam = 4" or "Bumrah - 2"
    const bowlLine = line.match(/^([A-Za-z.\s]{2,20})\s*[=:-]\s*(\d{1,2})$/)
    if (bowlLine) {
      const targetTeam = inningsIndex === 1 ? current.bowlingTeam : current.bowlingTeam2
      const playerName = fuzzyMatchPlayerName(bowlLine[1], players, targetTeam)
      const row = { player: playerName, overs: 1, runs: 0, wickets: Number.parseInt(bowlLine[2], 10) || 0 }
      if (inningsIndex === 1) current.bowling.push(row)
      else current.bowling2.push(row)
    }
  }

  if (current && (current.team1 || current.batting.length > 0)) {
    matches.push(current)
  }

  matches.forEach((m) => {
    const r1 = Number.parseInt(m.score1, 10)
    const r2 = Number.parseInt(m.score2, 10)
    if (Number.isFinite(r1) && Number.isFinite(r2) && m.team1 && m.team2) {
      m.winner = r1 >= r2 ? m.team1 : m.team2
    }
  })

  return matches
}

/** Analyze a scorebook image using Gemini Vision API (user-provided key) or Tesseract.js fallback. */
export async function analyzeScorebookImage(file, geminiApiKey = '') {
  const teams = getTeams()
  const players = getPlayers()

  if (geminiApiKey.trim()) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = String(reader.result || '')
        resolve(result.split(',')[1] || '')
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })

    const prompt = `You are a cricket scorebook reader for the RCG League (teams: ${teams
      .map((t) => t.shortName)
      .join(', ')}).
Extract ALL cricket matches visible in this handwritten scorebook image as strict JSON:
{
  "matches": [
    {
      "team1": "3-letter code e.g. RES",
      "team2": "3-letter code e.g. RKS",
      "score1": "runs/wickets e.g. 55/2",
      "score2": "runs/wickets e.g. 56/1",
      "oversTeam1": "5",
      "oversTeam2": "5",
      "tossWinner": "3-letter code or empty",
      "electedTo": "bat or bowl or empty",
      "winner": "3-letter code",
      "batting": [{ "player": "Name", "runs": 0, "balls": 0, "notOut": false }],
      "bowling": [{ "player": "Name", "overs": 1, "runs": 0, "wickets": 0 }],
      "batting2": [{ "player": "Name", "runs": 0, "balls": 0, "notOut": false }],
      "bowling2": [{ "player": "Name", "overs": 1, "runs": 0, "wickets": 0 }]
    }
  ]
}
Notes:
- Each batsman line like "Guptill :- ... = 45/16" means runs=45, balls=16. "*" or not-out box means notOut=true.
- Boxed totals like "69/2" are innings totals.
- Bowler boxes like "Sam = 4" give wickets=4.
Return ONLY valid JSON, no markdown.`

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiApiKey.trim()
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: file.type || 'image/jpeg', data: base64 } },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    )

    if (!resp.ok) {
      const errText = await resp.text()
      throw new Error(`Gemini Vision API error (${resp.status}): ${errText.slice(0, 180)}`)
    }

    const json = await resp.json()
    const rawOut = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
    const parsed = JSON.parse(rawOut)
    const extracted = (parsed.matches || []).map((m) => ({
      ...m,
      team1: (m.team1 || '').toUpperCase(),
      team2: (m.team2 || '').toUpperCase(),
      battingTeam: (m.team1 || '').toUpperCase(),
      bowlingTeam: (m.team2 || '').toUpperCase(),
      battingTeam2: (m.team2 || '').toUpperCase(),
      bowlingTeam2: (m.team1 || '').toUpperCase(),
      batting: (m.batting || []).map((b) => ({
        ...b,
        player: fuzzyMatchPlayerName(b.player, players, m.team1),
      })),
      bowling: (m.bowling || []).map((bw) => ({
        ...bw,
        player: fuzzyMatchPlayerName(bw.player, players, m.team2),
      })),
      batting2: (m.batting2 || []).map((b) => ({
        ...b,
        player: fuzzyMatchPlayerName(b.player, players, m.team2),
      })),
      bowling2: (m.bowling2 || []).map((bw) => ({
        ...bw,
        player: fuzzyMatchPlayerName(bw.player, players, m.team1),
      })),
    }))
    return { engine: 'Gemini Vision AI', rawText: rawOut, matches: extracted }
  }

  // Fallback: Offline Browser OCR with Tesseract.js
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  const {
    data: { text },
  } = await worker.recognize(file)
  await worker.terminate()

  const extracted = parseScorebookText(text, teams, players)
  return { engine: 'Browser OCR (Tesseract)', rawText: text, matches: extracted }
}
