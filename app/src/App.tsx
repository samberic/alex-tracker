import { useEffect } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import Home from './pages/Home';
import Journeys from './pages/Journeys';
import JourneyDetail from './pages/JourneyDetail';
import Settings from './pages/Settings';
import Export from './pages/Export';
import { setDeepLinkHandler } from './lib/notifications';

export default function App() {
  const navigate = useNavigate();

  useEffect(() => setDeepLinkHandler((id) => navigate(`/journey/${id}`)), [navigate]);

  return (
    <div className="app">
      <div className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/journeys" element={<Journeys />} />
          <Route path="/journey/:id" element={<JourneyDetail />} />
          <Route path="/export" element={<Export />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </div>
      <nav className="tabs">
        {[
          { to: '/', label: 'Home' },
          { to: '/journeys', label: 'Journeys' },
          { to: '/export', label: 'Export' },
          { to: '/settings', label: 'Settings' },
        ].map((t) => (
          <NavLink key={t.to} to={t.to} end className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
