import { ROLES, areaOf } from '../utils/roles';
import '../styles/navbar.css';

export default function Navbar({
  user,
  allowedRoles,
  activeRole,
  onSelectRole,
  onLogout,
  onToggleTheme,
  isOpen = true,
  onClose,
}) {
  const handleRoleClick = (key) => {
    onSelectRole(key);
    if (typeof window !== 'undefined' && window.innerWidth <= 900 && typeof onClose === 'function') {
      onClose();
    }
  };

  return (
    <aside className={`navbar-aside ${isOpen ? 'navbar-mobile-open' : ''}`}>
      <div className="brand">
        <div className="brand-main">
          <svg width="32" height="32" viewBox="0 0 34 34" aria-hidden="true">
            <rect
              x="3"
              y="17"
              width="28"
              height="12"
              rx="3"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <path
              d="M7 17c0-6 4-10 10-10s10 4 10 10"
              fill="var(--steam)"
              stroke="currentColor"
              strokeWidth="2.2"
            />
            <path
              d="M12 4c-1.5 1.5 1.5 2.5 0 4M20 3c-1.5 1.5 1.5 2.5 0 4"
              stroke="var(--accent)"
              strokeWidth="1.8"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <b>PAOLOTORY</b>
            <small>Enterprise</small>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            className="navbar-close-btn"
            onClick={onClose}
            aria-label="Sembunyikan menu navigasi"
            title="Sembunyikan navigasi"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        )}
      </div>

      <div className="nav-section">
        <div className="rolehead" id="rolehead">
          {allowedRoles.length > 1 ? 'Area kerja' : 'Area kerja Anda'}
        </div>
        <div className="roles" role="group" aria-labelledby="rolehead">
          {allowedRoles.map((key) => (
            <button
              key={key}
              type="button"
              className="role"
              aria-pressed={activeRole === key}
              onClick={() => handleRoleClick(key)}
            >
              {ROLES[key].label}
              <span>{ROLES[key].sub}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="usercard">
        <b>{user.name}</b>
        <span className="small muted">{ROLES[areaOf(user.role)]?.label}</span>
        <span className="small muted">{user.email}</span>
        <button type="button" className="btn sm" onClick={onLogout}>
          Keluar
        </button>
      </div>

      <div className="side-foot">
        <button type="button" className="link" onClick={onToggleTheme}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
          </svg>
          Ganti tema terang/gelap
        </button>
      </div>
    </aside>
  );
}
