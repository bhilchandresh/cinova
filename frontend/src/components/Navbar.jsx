import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { getInitials } from '../utils/format';
import AssetSvgIcon from './AssetSvgIcon';
import BrandLogo from './BrandLogo';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user } = useAuth();
  const { totalNotifications } = useBuddies();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = user
    ? [
        { to: '/dashboard', label: 'Dashboard', iconName: 'dashboard' },
        { to: '/buddies', label: 'Friends', iconName: 'twopeople', badge: totalNotifications },
        { to: '/history', label: 'Watch History', iconName: 'watchhistory' },
      ]
    : [];

  const isActive = (path) => location.pathname === path;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const publicAnchors = [
    { href: '#features', label: 'Features' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#about', label: 'About' },
  ];

  const isLanding = location.pathname === '/';

  const handleAnchorClick = (e, hash) => {
    setMobileOpen(false);
    if (isLanding) {
      e.preventDefault();
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const renderUserAvatar = (sizeClass) =>
    user.avatar ? (
      <img src={user.avatar} alt={user.name} className={`rounded-full object-cover ${sizeClass}`} />
    ) : (
      getInitials(user.name)
    );

  return (
    <header className="sticky top-0 z-40 border-b border-[#383842] bg-[#050507]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to={user ? '/dashboard' : '/'} className="flex items-center">
          <BrandLogo size="sm" showTagline />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map(({ to, label, iconName, badge }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                className={`group relative flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? 'border-[#4B0082] bg-[#4B0082] text-[#FFFFFF]'
                    : 'border-transparent text-[#A1A1AA] hover:bg-[#111118] hover:text-[#FFFFFF]'
                }`}
              >
                <AssetSvgIcon
                  name={iconName}
                  className={`h-4 w-4 ${
                    active ? 'text-[#FFFFFF]' : 'text-[#A1A1AA] group-hover:text-[#FFFFFF]'
                  }`}
                />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold leading-none text-black">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}

          {user ? (
            <div className="ml-3 flex items-center gap-2.5 border-l border-[#383842] pl-3">
              <NotificationBell />
              <Link
                to="/profile"
                className={`group flex items-center gap-2.5 rounded-full border py-1 pl-1 pr-3.5 text-sm text-[#FFFFFF] transition-colors duration-150 ${
                  isActive('/profile')
                    ? 'border-[#4B0082] bg-[#4B0082]'
                    : 'border-[#383842] bg-[#050507] hover:border-[#5A189A] hover:bg-[#0B0B10]'
                }`}
              >
                <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#383842] bg-[#0B0B10] text-xs font-bold text-[#FFFFFF]">
                  {renderUserAvatar('h-full w-full')}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#050507] bg-emerald-400" />
                </span>
                <span className="max-w-[120px] truncate font-medium text-[#FFFFFF]">
                  {user.name}
                </span>
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {publicAnchors.map(({ href, label }) => (
                <a
                  key={href}
                  href={isLanding ? href : `/${href}`}
                  onClick={(e) => handleAnchorClick(e, href)}
                  className="rounded-xl border border-transparent px-3.5 py-2 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-[#111118] hover:text-[#FFFFFF]"
                >
                  {label}
                </a>
              ))}
              <Link
                to="/register"
                className="ml-2 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#4B0082] px-4 py-2 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A]"
              >
                <Zap className="h-3.5 w-3.5 fill-current text-[#FFFFFF]" />
                Enter CINOVA
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile right controls */}
        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationBell />}
          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-xl border border-[#383842] bg-[#0B0B10] p-2 text-[#FFFFFF] transition-colors hover:border-[#4B0082]"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-[#383842] bg-[#050507] px-4 py-4 md:hidden">
          {user ? (
            <div className="flex flex-col gap-1.5">
              {navItems.map(({ to, label, iconName, badge }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive(to)
                      ? 'border-[#4B0082] bg-[#4B0082] text-[#FFFFFF]'
                      : 'border-transparent text-[#A1A1AA] hover:bg-[#111118] hover:text-[#FFFFFF]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <AssetSvgIcon name={iconName} className="h-4 w-4" />
                    {label}
                  </span>
                  {badge > 0 && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-black">
                      {badge}
                    </span>
                  )}
                </Link>
              ))}

              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className={`mt-2 flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                  isActive('/profile')
                    ? 'border-[#7c3aed] bg-[#6d28d9]'
                    : 'border-[#383842] bg-[#0B0B10] hover:border-[#4B0082]'
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#383842] bg-[#050507] text-xs font-bold text-[#FFFFFF]">
                  {renderUserAvatar('h-full w-full')}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[#FFFFFF]">
                    {user.name}
                  </span>
                  {user.email && (
                    <span className="block truncate text-xs text-[#A1A1AA]">{user.email}</span>
                  )}
                </span>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {publicAnchors.map(({ href, label }) => (
                <a
                  key={href}
                  href={isLanding ? href : `/${href}`}
                  onClick={(e) => handleAnchorClick(e, href)}
                  className="rounded-xl border border-transparent px-3.5 py-2.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:bg-[#111118] hover:text-[#FFFFFF]"
                >
                  {label}
                </a>
              ))}
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="mt-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#4B0082] px-4 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A]"
              >
                <Zap className="h-3.5 w-3.5 fill-current text-[#FFFFFF]" />
                Enter CINOVA
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
