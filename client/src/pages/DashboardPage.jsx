import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Navbar from '../layout/Navbar';
import Toast from '../components/Toast';
import { ROLES, ACCESS, ROLE_HEADS, areaOf } from '../utils/roles';
// [INTEGRASI BACKEND: Import fetchRoleData untuk memuat data riil dari database PostgreSQL]
import { getInitialData, fetchRoleData } from '../api/erpService';
import { tabBadge } from '../utils/erpHelpers';
import OwnerView from './roles/OwnerView';
import ProduksiView from './roles/ProduksiView';
import KasirView from './roles/KasirView';
import KurirView from './roles/KurirView';
import MitraView from './roles/MitraView';

// Area kerja -> komponen tampilannya
const VIEWS = {
  owner: OwnerView,
  produksi: ProduksiView,
  kasir: KasirView,
  pengantar: KurirView,
  mitra: MitraView,
};

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function toggleTheme() {
  const root = document.documentElement;
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const current = root.dataset.theme || (dark ? 'dark' : 'light');
  root.dataset.theme = current === 'dark' ? 'light' : 'dark';
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [user] = useState(readUser);
  const allowedRoles = (user && ACCESS[areaOf(user.role)]) || [];
  const [activeRole, setActiveRole] = useState(allowedRoles[0]);
  const [tabs, setTabs] = useState({});
  const [data, setData] = useState(getInitialData);
  const [toast, setToast] = useState('');
  const closeToast = useCallback(() => setToast(''), []);

  // State untuk menampilkan / menyembunyikan navbar
  const [navbarOpen, setNavbarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth > 900;
    }
    return true;
  });

  const toggleNavbar = () => setNavbarOpen((prev) => !prev);
  const closeNavbar = () => setNavbarOpen(false);

  // [INTEGRASI BACKEND: Sinkronisasi data riil dari PostgreSQL ke dashboard]
  const userRole = user?.role;
  const refreshData = useCallback(async () => {
    if (!userRole) return;
    try {
      const freshData = await fetchRoleData(userRole);
      setData(freshData);
    } catch (err) {
      setToast(err.message || 'Gagal memuat data dari server.');
    }
  }, [userRole]);

  useEffect(() => {
    let ignore = false;
    if (localStorage.getItem('token') && userRole) {
      fetchRoleData(userRole)
        .then((freshData) => {
          if (!ignore) setData(freshData);
        })
        .catch((err) => {
          if (!ignore) setToast(err.message || 'Gagal memuat data dari server.');
        });
    }
    return () => {
      ignore = true;
    };
  }, [userRole]);

  if (!localStorage.getItem('token') || !user || allowedRoles.length === 0) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const View = VIEWS[activeRole];
  const tab = tabs[activeRole] ?? 0;

  return (
    <div className={`app ${navbarOpen ? '' : 'navbar-hidden'}`}>
      <div
        className={`navbar-backdrop ${navbarOpen ? 'active' : ''}`}
        onClick={closeNavbar}
        aria-hidden="true"
      />
      <Navbar
        user={user}
        allowedRoles={allowedRoles}
        activeRole={activeRole}
        onSelectRole={setActiveRole}
        onLogout={handleLogout}
        onToggleTheme={toggleTheme}
        isOpen={navbarOpen}
        onClose={closeNavbar}
      />
      <main>
        <div className="top-header-bar">
          <div className="top-header-left">
            <button
              type="button"
              className="navbar-toggle-btn"
              onClick={toggleNavbar}
              aria-label={navbarOpen ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
              title={navbarOpen ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
              <span className="navbar-toggle-text">
                {navbarOpen ? 'Sembunyikan Navigasi' : 'Tampilkan Navigasi'}
              </span>
            </button>
            <div className="top-header-title">
              <h1>{ROLES[activeRole]?.label}</h1>
              <p>{ROLE_HEADS[activeRole]}</p>
            </div>
          </div>
        </div>

        <div className="tabs" role="tablist">
          {ROLES[activeRole]?.tabs.map((name, i) => (
            <button
              key={name}
              type="button"
              className="tab"
              role="tab"
              aria-selected={i === tab}
              onClick={() => setTabs({ ...tabs, [activeRole]: i })}
            >
              {name}
              {tabBadge(data, activeRole, i) > 0 && (
                <>
                  {' '}
                  <span className="pill warn">{tabBadge(data, activeRole, i)}</span>
                </>
              )}
            </button>
          ))}
        </div>
        <div className="stack" role="tabpanel">
          {View && (
            <View
              tab={tab}
              data={data}
              setData={setData}
              notify={setToast}
              user={user}
              refreshData={refreshData}
              goTab={(i) => setTabs({ ...tabs, [activeRole]: i })}
            />
          )}
        </div>
      </main>
      <Toast message={toast} onClose={closeToast} />
    </div>
  );
}
