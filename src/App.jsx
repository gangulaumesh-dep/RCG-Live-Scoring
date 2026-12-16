import './App.css'
import Navbar from './components/Navbar'

import AddMatch from './pages/AddMatch'
import Home from './pages/Home'
import Teams from './pages/Teams'
import TeamDetails from './pages/TeamDetails'
import Players from './pages/Players'
import PlayerDetails from './pages/PlayerDetails'
import Matches from './pages/Matches'
import Archive from './pages/Archive'
import MatchDetails from './pages/MatchDetails'
import PointsTable from './pages/PointsTable'
import Rankings from './pages/Rankings'
import Records from './pages/Records'
import Playoffs from './pages/Playoffs'
import History from './pages/History'
import HallOfFame from './pages/HallOfFame'
import SeasonManagement from './pages/SeasonManagement'
import SquadManagement from './pages/SquadManagement'
import MegaAuction from './pages/MegaAuction'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/add-match" element={<AddMatch />} />
        <Route path="/teams" element={<Teams />} />
        <Route path="/teams/:shortName" element={<TeamDetails />} />
        <Route
  path="/archive"
  element={<Archive />}
/>
        <Route path="/players" element={<Players />} />
        <Route path="/players/:id" element={<PlayerDetails />} />
        <Route path="/matches" element={<Matches />} />
        <Route path="/matches/:id" element={<MatchDetails />} />
        <Route path="/pointstable" element={<PointsTable />} />
        <Route path="/rankings" element={<Rankings />} />
        <Route path="/records" element={<Records />} />
        <Route path="/playoffs"element={<Playoffs />}/>
        <Route path="/history" element={<History />} />
        <Route
  path="/seasonmanagement"
  element={<SeasonManagement />}
/>
        <Route
  path="/squadmanagement"
  element={<SquadManagement />}
/>
        <Route path="/auction" element={<MegaAuction />} />
        <Route
  path="/halloffame"
  element={<HallOfFame />}
/>
      </Routes>
    </BrowserRouter>
  )
}

export default App