import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle, User, Mail, Lock, Eye, EyeOff, Clapperboard, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CINEMA_IMAGES } from '../assets/images';
import BrandLogo from '../components/BrandLogo';
import AvatarPicker from '../components/AvatarPicker';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatar, setAvatar] = useState('/avatars/female-10.png');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register(name, email, password, avatar || null);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (!err.response
            ? err.message === 'Network Error'
              ? 'Cannot reach the server. Check that the backend is running and CORS/VITE_API_URL are configured.'
              : err.message
            : 'Registration failed. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-12">
      {/* Electric Lightning Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 bg-cover bg-center opacity-35"
        style={{ backgroundImage: `url(${CINEMA_IMAGES.electricLightning})` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-[#02040a]/90 via-[#030816]/80 to-[#02040a]"
      />

      <div className="glass-panel animate-scale-pop grid w-full max-w-4xl overflow-hidden rounded-3xl lg:grid-cols-12">
        {/* Left Electric Showcase */}
        <div className="relative hidden flex-col justify-between overflow-hidden p-8 lg:col-span-5 lg:flex">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${CINEMA_IMAGES.neonTheater})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#02040a] via-[#030a1e]/60 to-[#02040a]/85"
          />

          <div className="relative">
            <BrandLogo size="md" showTagline />
          </div>

          <div className="relative space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-[#020818]/75 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur-md">
              <Clapperboard className="h-3 w-3 text-cyan-300" />
              Up to 5 Private Seats
            </span>
            <h2 className="font-display text-2xl font-bold leading-snug text-white">
              One Movie. Infinite Reactions.
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              Frame-locked playback, live chatboard, one-tap squad invites, and a 7-day Replay Vault.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          <div className="mb-6">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/35 to-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40 shadow-[0_0_24px_-6px_rgba(34,211,238,0.6)]">
              <UserPlus className="h-6 w-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Claim your CINOVA pass
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Join private watch rooms with friends and family.
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/45 p-3.5 text-sm text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="input-electric w-full rounded-xl py-2.5 pl-10 pr-4 text-sm placeholder-slate-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="input-electric w-full rounded-xl py-2.5 pl-10 pr-4 text-sm placeholder-slate-500 outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 chars"
                    className="input-electric w-full rounded-xl py-2.5 pl-10 pr-10 text-sm placeholder-slate-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-cyan-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-electric w-full rounded-xl py-2.5 pl-10 pr-4 text-sm placeholder-slate-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-400/20 bg-blue-950/35 p-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyan-400/50 bg-blue-900/40 text-xs font-bold text-cyan-200">
                    {avatar ? (
                      <img src={avatar} alt="Selected avatar" className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-5 w-5 text-cyan-300" />
                    )}
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                      Gen-Z Profile Avatar
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Pick from 20 original styles (or change anytime later)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAvatarPicker((prev) => !prev)}
                  className="btn-electric-cyan inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-cyan-100"
                >
                  <span>{showAvatarPicker ? 'Hide' : 'Choose'}</span>
                  {showAvatarPicker ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showAvatarPicker && (
                <div className="glass-inset mt-3 rounded-2xl p-3.5">
                  <AvatarPicker
                    value={avatar}
                    onChange={setAvatar}
                    compact
                    allowCustomUrl={false}
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-electric-primary mt-2 w-full rounded-xl py-3.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link
              to="/login"
              state={{ from: redirectTo }}
              className="font-semibold text-cyan-300 transition hover:text-cyan-200"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
