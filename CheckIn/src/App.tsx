
import './App.css'
import AppRoutes from './routes/AppRoutes';
import NavBar from './components/layout/NavBar';
import SiteAdditions from './additions/SiteAdditions'; // תוספת של Claude

function App() {

  return (
    <>
      <NavBar />
      <AppRoutes />
      <SiteAdditions /> {/* תוספת של Claude: עיצוב, עוזר ובדיקות זמינות */}
    </>
  )
}

export default App
