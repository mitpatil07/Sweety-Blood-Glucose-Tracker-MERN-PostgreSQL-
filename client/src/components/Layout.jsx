import { NavLink, Link } from 'react-router-dom';
import { BarChart3, Droplet, LogOut, NotebookPen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Droplet size={18} strokeWidth={2.4} />
            </span>
            <span>Sweety</span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <NotebookPen size={16} />
              Readings
            </NavLink>
            <NavLink
              to="/reports"
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <BarChart3 size={16} />
              Reports
            </NavLink>
          </nav>

          <div className="user-menu">
            <span className="user-name">{user?.name}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              <LogOut size={15} />
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">{children}</main>
    </div>
  );
}
