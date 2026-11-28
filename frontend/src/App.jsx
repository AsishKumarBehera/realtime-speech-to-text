import { NavLink, Route, Routes } from 'react-router-dom';
import RecordPage from './pages/RecordPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';

export default function App() {
  return (
    <>
      <header className="navbar">
        <span className="brand">🎙️ Speech to Text</span>
        <nav>
          <NavLink to="/" end>Record</NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<RecordPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
