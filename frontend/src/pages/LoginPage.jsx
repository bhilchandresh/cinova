import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Zap } from 'lucide-react';
import AssetSvgIcon from '../components/AssetSvgIcon';
import { useAuth } from '../context/AuthContext';
import { CINEMA_IMAGES } from '../assets/images';
import BrandLogo from '../components/BrandLogo';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (!err.response
            ? err.message === 'Network Error'
              ? 'Cannot reach the server. Check that the backend is running and CORS/VITE_API_URL are configured.'
              : err.message
            : 'Invalid email or password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[#070B14] px-4 py-12 text-white">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-[#263449] bg-[#101827] lg:grid-cols-12">
        {/* Left Showcase */}
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#263449] bg-[#050B18] p-8 lg:col-span-5 lg:flex">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center grayscale opacity-20"
            style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#050B18]/80"
          />

          <div className="relative">
            <BrandLogo size="md" showTagline />
          </div>

          <div className="relative space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#263449] bg-[#131D2D] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              <Zap className="h-3 w-3 fill-current text-[#00D4FF]" />
              SyncWorld Access
            </span>
            <h2 className="font-display text-2xl font-bold leading-snug text-white">
              Your Squad. Your Screen. Your Rules.
            </h2>
            <p className="text-xs leading-relaxed text-[#A1AAB8]">
              Jump back into live watch rooms, accept direct squad invites, and pick up right where
              you paused.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          <div className="mb-7">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#263449] bg-[#131D2D] text-[#00B7FF]">
              <AssetSvgIcon name="logout" className="h-6 w-6 text-[#00B7FF]" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Back for another round
            </h1>
            <p className="mt-1 text-sm text-[#A1AAB8]">
              Sign in to enter your watch rooms and Replay Vault.
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/45 bg-[#1c090c] p-3.5 text-sm text-red-200">
              <AssetSvgIcon name="info" className="mt-0.5 h-4 w-4 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1AAB8]">
                Email Address
              </label>
              <div className="relative">
                <AssetSvgIcon
                  name="mail"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718096]"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="input-field w-full rounded-xl py-3 pl-10 pr-4 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1AAB8]">
                Password
              </label>
              <div className="relative">
                <AssetSvgIcon
                  name="lock"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#718096]"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field w-full rounded-xl py-3 pl-10 pr-11 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#A1AAB8] transition-colors hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary mt-2 w-full rounded-xl py-3.5 text-sm font-bold disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-[#A1AAB8]">
            New to CINOVA?{' '}
            <Link
              to="/register"
              state={{ from: redirectTo }}
              className="font-semibold text-[#00D4FF] transition-colors hover:text-white"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
