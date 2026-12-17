import { Link } from 'react-router-dom';
import { Clapperboard, Film, History, ShieldCheck, Users } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { CINEMA_IMAGES } from '../assets/images';

export default function Footer() {
  const { user } = useAuth();

  return (
    <footer className="relative mt-20 overflow-hidden border-t border-cyan-400/20 bg-[#02040a]">
      {/* Electric lightning atmospheric backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-20"
        style={{ backgroundImage: `url(${CINEMA_IMAGES.electricLightning})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#02040a] via-[#02040a]/90 to-[#02040a]/85"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/75 to-transparent shadow-[0_0_16px_rgba(34,211,238,0.85)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link to={user ? '/dashboard' : '/'} className="inline-flex">
              <BrandLogo size="md" showTagline />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Different Screens. Same Madness. Invite-only 5-seat sync rooms engineered for
              friends, couples, and squads who refuse to let distance ruin movie night.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-blue-950/40 px-3.5 py-1.5 text-xs text-cyan-200">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
              <span>Private 5-seat rooms · Real-time Socket.IO sync</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 md:col-span-7 md:grid-cols-3">
            <div>
              <h4 className="font-display text-xs font-bold uppercase tracking-widest text-cyan-300">
                Universe
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link to="/" className="transition hover:text-cyan-200">
                    Home Showcase
                  </Link>
                </li>
                {user ? (
                  <>
                    <li>
                      <Link to="/dashboard" className="transition hover:text-cyan-200">
                        Command Lounge
                      </Link>
                    </li>
                    <li>
                      <Link to="/buddies" className="transition hover:text-cyan-200">
                        Squad &amp; Invites
                      </Link>
                    </li>
                    <li>
                      <Link to="/history" className="transition hover:text-cyan-200">
                        Replay Vault
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link to="/login" className="transition hover:text-cyan-200">
                        Sign In
                      </Link>
                    </li>
                    <li>
                      <Link to="/register" className="transition hover:text-cyan-200">
                        Join CINOVA
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>

            <div>
              <h4 className="font-display text-xs font-bold uppercase tracking-widest text-cyan-300">
                Core Tech
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                <li className="flex items-center gap-2">
                  <Clapperboard className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Frame-Locked Sync</span>
                </li>
                <li className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-blue-400" />
                  <span>One-Tap Squad Invites</span>
                </li>
                <li className="flex items-center gap-2">
                  <Film className="h-3.5 w-3.5 text-sky-400" />
                  <span>Any-Member Uploads</span>
                </li>
                <li className="flex items-center gap-2">
                  <History className="h-3.5 w-3.5 text-indigo-400" />
                  <span>7-Day Replay Vault</span>
                </li>
              </ul>
            </div>

            <div className="col-span-2 md:col-span-1">
              <h4 className="font-display text-xs font-bold uppercase tracking-widest text-cyan-300">
                Access
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                {user ? (
                  <li>
                    <Link to="/profile" className="transition hover:text-cyan-200">
                      Identity &amp; Security
                    </Link>
                  </li>
                ) : (
                  <li>
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 transition hover:text-cyan-200"
                    >
                      Press Play Tonight →
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-cyan-400/15 pt-6 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} CINOVA SyncWorld. Powered by real-time sync.</p>
          <p className="text-slate-500">Less scrolling. More watching together.</p>
        </div>
      </div>
    </footer>
  );
}
