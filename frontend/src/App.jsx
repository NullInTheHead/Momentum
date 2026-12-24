import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  Outlet,
  Link,
  useLocation,
} from 'react-router-dom';
import {
  CalendarDays,
  ChartNoAxesCombined,
  LayoutGrid,
  Users,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { useAuth, useAction } from './context/hooks';
import { Avatar, Brand, ErrorNote, Waiting } from './components/common';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CreateHabit from './pages/CreateHabit';
import HabitDetail from './pages/HabitDetail';
import History from './pages/History';
import Stats from './pages/Stats';
import Friends from './pages/Friends';
import Profile from './pages/Profile';

const links = [
  ['/dashboard', 'Today', <LayoutGrid size={20} />],
  ['/history', 'History', <CalendarDays size={20} />],
  ['/stats', 'Insights', <ChartNoAxesCombined size={20} />],
  ['/friends', 'Partners', <Users size={20} />],
];

function Shell() {
  const { user, loading, leave, demo } = useAuth();
  const { pathname } = useLocation();
  const action = useAction();
  if (loading)
    return (
      <div className="startup">
        <Waiting message="Checking your session…" />
        <Link className="text-btn" to="/login">
          Sign in or explore the demo
        </Link>
      </div>
    );
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="shell">
      <a className="skip" href="#page">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link to="/dashboard" className="brand-link">
          <Brand />
        </Link>
        <nav aria-label="Main navigation">
          {links.map(([path, title, icon]) => (
            <NavLink key={path} to={path}>
              {icon}
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <NavLink to="/profile" className="row profile-nav">
            <Avatar person={user} />
            <span className="profile-action">Profile</span>
            <div className="profile-name">
              <strong>{user.name || user.username}</strong>
              <span>@{user.username}</span>
            </div>
            <ChevronRight size={16} />
          </NavLink>
          <button
            className="row signout"
            onClick={() => action.run(() => leave())}
            disabled={action.busy}
          >
            <LogOut size={17} />
            {demo ? 'Exit demo' : 'Sign out'}
          </button>
        </div>
      </aside>
      <main id="page">
        {demo && (
          <div className="demo-note">
            <span>
              <b>Demo</b> Sample data in this tab only.
            </span>
            <button className="text-btn" onClick={() => leave()}>
              Exit demo
            </button>
          </div>
        )}
        <ErrorNote message={action.error} />
        <Outlet key={pathname} />
      </main>
    </div>
  );
}

function Entry() {
  const { user } = useAuth();
  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Shell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/habits/create" element={<CreateHabit />} />
            <Route path="/habit/:id" element={<HabitDetail />} />
            <Route path="/history" element={<History />} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/friends" element={<Friends />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<Entry />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
