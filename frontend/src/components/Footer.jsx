import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import AssetSvgIcon from './AssetSvgIcon';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();

  const linkClass =
    'inline-block rounded-md transition-colors duration-150 hover:text-[#A78BFA] focus-visible:text-[#A78BFA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B0082]';

  return (
    <footer className="mt-14 border-t border-[#383842] bg-[#050507] text-[#FFFFFF]">
      <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-10">
        <div className="grid gap-8 md:grid-cols-12 md:gap-6 lg:gap-10">
          {/* Brand Section */}
          <div className="md:col-span-5">
            <Link
              to={user ? '/dashboard' : '/'}
              className="inline-flex rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4B0082]"
            >
              <BrandLogo size="md" showTagline />
            </Link>

            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-[#A1A1AA]">
              Different screens. One shared experience. Watch together, wherever you are.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#383842] bg-[#0B0B10] px-3.5 py-1.5 text-xs text-[#FFFFFF]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
              <span>Private 5-seat rooms · Real-time Socket.IO sync</span>
            </div>
          </div>

          {/* Three Navigation Columns */}
          <div className="grid grid-cols-1 gap-7 sm:grid-cols-3 md:col-span-7 md:gap-6">
            <div>
              <h4 className="font-display text-[11px] font-bold uppercase tracking-widest text-[#A78BFA]">
                Universe
              </h4>
              <ul className="mt-3.5 space-y-2 text-sm text-[#A1A1AA]">
                <li>
                  <Link to="/" className={linkClass}>
                    Home Showcase
                  </Link>
                </li>
                {user ? (
                  <>
                    <li>
                      <Link to="/dashboard" className={linkClass}>
                        Command Lounge
                      </Link>
                    </li>
                    <li>
                      <Link to="/buddies" className={linkClass}>
                        Squad &amp; Invites
                      </Link>
                    </li>
                    <li>
                      <Link to="/history" className={linkClass}>
                        Replay Vault
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link to="/login" className={linkClass}>
                        Command Lounge
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className={linkClass}>
                        Join CINOVA
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>

            <div>
              <h4 className="font-display text-[11px] font-bold uppercase tracking-widest text-[#A78BFA]">
                Core Features
              </h4>
              <ul className="mt-3.5 space-y-2 text-sm text-[#A1A1AA]">
                <li className="flex items-center gap-2">
                  <AssetSvgIcon name="video" className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Frame-Locked Sync</span>
                </li>
                <li className="flex items-center gap-2">
                  <AssetSvgIcon name="twopeople" className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>One-Tap Squad Invites</span>
                </li>
                <li className="flex items-center gap-2">
                  <AssetSvgIcon name="movie" className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Any-Member Uploads</span>
                </li>
                <li className="flex items-center gap-2">
                  <AssetSvgIcon name="time" className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>7-Day Replay Vault</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-display text-[11px] font-bold uppercase tracking-widest text-[#A78BFA]">
                Account
              </h4>
              <ul className="mt-3.5 space-y-2 text-sm text-[#A1A1AA]">
                {user ? (
                  <>
                    <li>
                      <Link to="/profile" className={linkClass}>
                        Identity &amp; Security
                      </Link>
                    </li>
                    <li>
                      <Link to="/profile#profile-display-name" className={linkClass}>
                        Profile Settings
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link to="/login" className={linkClass}>
                        Sign In
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className={linkClass}>
                        Create Account
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[#383842] pt-5 text-xs text-[#A1A1AA] sm:flex-row sm:items-center">
          <p>© 2026 CINOVA SyncWorld. All rights reserved.</p>
          <p>Less scrolling. More watching together.</p>
        </div>
      </div>
    </footer>
  );
}
