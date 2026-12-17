import { Link, useLocation, useNavigate } from 'react-router-dom';
import { History, Home, LogOut, User, Users, Menu, X, Zap } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { getInitials } from '../utils/format';
import BrandLogo from './BrandLogo';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { totalNotifications } = useBuddies();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = user
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: Home },
        { to: '/buddies', label: 'Friends', icon: Users, badge: totalNotifications },
        { to: '/history', label: 'Watch History', icon: History },
        { to: '/profile', label: 'Profile', icon: User },
      ]
    : [];

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/15 bg-[#02050e]/82 backdrop-blur-2xl">
      {/* Electric-blue neon hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent shadow-[0_0_12px_rgba(34,211,238,0.8)]"
      />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to={user ? '/dashboard' : '/'} className="flex items-center">
          <BrandLogo size="sm" showTagline />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map(({ to, label, icon: Icon, badge }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                className={`group relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-blue-600/25 via-cyan-500/15 to-blue-500/15 text-white ring-1 ring-cyan-400/50 shadow-[0_0_24px_-6px_rgba(34,211,238,0.65)]'
                    : 'text-slate-300 hover:bg-blue-500/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                    active ? 'text-cyan-300' : 'text-slate-400 group-hover:text-cyan-300'
                  }`}
                />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.8)]">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}

          {user ? (
            <div className="ml-3 flex items-center gap-2.5 border-l border-cyan-400/15 pl-4">
              <Link
                to="/profile"
                className="group flex items-center gap-2.5 rounded-full border border-cyan-400/20 bg-blue-950/35 py-1 pl-1 pr-3.5 text-sm text-slate-100 transition hover:border-cyan-400/55 hover:bg-blue-900/40 hover:shadow-[0_0_20px_-6px_rgba(34,211,238,0.5)]"
              >
                <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/40 to-cyan-400/35 text-xs font-bold text-cyan-100 ring-1 ring-cyan-400/40">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    getInitials(user.name)
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-cyan-400 ring-2 ring-[#02050e] shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                </span>
                <span className="max-w-[120px] truncate font-medium">{user.name}</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Log out"
                className="flex items-center gap-1.5 rounded-xl border border-cyan-400/20 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/55 hover:bg-blue-500/15 hover:text-cyan-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-blue-500/10 hover:text-cyan-200"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white"
              >
                <Zap className="h-3.5 w-3.5 fill-current text-cyan-200" />
                Enter CINOVA
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-xl border border-cyan-400/25 bg-blue-950/40 p-2 text-cyan-200 transition hover:bg-blue-900/50 md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="animate-fade-up border-t border-cyan-400/15 bg-[#030712]/95 px-4 py-4 backdrop-blur-2xl md:hidden">
          {user ? (
            <div className="flex flex-col gap-1.5">
              <div className="mb-2 flex items-center gap-3 rounded-xl border border-cyan-400/20 bg-blue-950/35 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/40 to-cyan-400/35 text-xs font-bold text-cyan-100 ring-1 ring-cyan-400/40">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    getInitials(user.name)
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                </div>
              </div>

              {navItems.map(({ to, label, icon: Icon, badge }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive(to)
                      ? 'bg-gradient-to-r from-blue-600/25 to-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/40'
                      : 'text-slate-300 hover:bg-blue-500/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-cyan-300" />
                    {label}
                  </span>
                  {badge > 0 && (
                    <span className="rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                      {badge}
                    </span>
                  )}
                </Link>
              ))}
              <button
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                className="mt-2 flex items-center gap-2.5 rounded-xl border border-cyan-400/25 bg-blue-500/10 px-3.5 py-2.5 text-left text-sm font-medium text-cyan-200 hover:bg-blue-500/20"
              >
                <LogOut className="h-4 w-4" />
                Logout ({user.name})
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-cyan-400/20 bg-white/[0.04] px-3 py-2.5 text-center text-sm font-medium text-slate-200 hover:bg-blue-500/10"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="btn-electric-primary rounded-xl px-3 py-2.5 text-center text-sm font-bold text-white"
              >
                Enter CINOVA
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
