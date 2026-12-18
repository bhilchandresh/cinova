import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import AssetSvgIcon from '../components/AssetSvgIcon';
import { useAuth } from '../context/AuthContext';
import { CINEMA_IMAGES } from '../assets/images';
import { GENZ_AVATARS } from '../utils/genZAvatars';
import BrandLogo from '../components/BrandLogo';
import AvatarPicker from '../components/AvatarPicker';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordStrength(value) {
  if (!value) return { score: 0, label: '', barClass: 'bg-[#383842]', textClass: 'text-[#A1A1AA]' };
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 1;

  if (value.length < 6) {
    return { score: 1, label: 'Too short (min 6 characters)', barClass: 'bg-red-500', textClass: 'text-red-300' };
  }
  if (score <= 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-amber-400', textClass: 'text-amber-300' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-[#A78BFA]', textClass: 'text-[#A78BFA]' };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-emerald-400', textClass: 'text-emerald-300' };
}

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
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [touched, setTouched] = useState({ name: false, email: false, password: false, confirm: false });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!avatarModalOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setAvatarModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [avatarModalOpen]);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const nameInvalid = touched.name && !trimmedName;
  const emailInvalid = touched.email && (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail));
  const passwordTooShort = touched.password && password.length > 0 && password.length < 6;
  const confirmEntered = confirmPassword.length > 0;
  const passwordsMatch = confirmEntered && password === confirmPassword;
  const passwordsMismatch = confirmEntered && password !== confirmPassword;
  const strength = getPasswordStrength(password);

  const selectedAvatarMeta = GENZ_AVATARS.find((item) => item.url === avatar) || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccessMsg('');
    setTouched({ name: true, email: true, password: true, confirm: true });

    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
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
      await register(trimmedName, trimmedEmail, password, avatar || null);
      setSuccessMsg('Account created! Entering CINOVA...');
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
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-x-clip bg-[#050507] px-4 py-8 text-[#FFFFFF] sm:px-6 sm:py-12">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-[#383842] bg-[#0B0B10] lg:grid-cols-12">
        {/* Left Branding Panel (compact banner on mobile/tablet, full split column on desktop) */}
        <div className="relative flex flex-col justify-between gap-6 overflow-hidden border-b border-[#383842] bg-[#050507] p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r lg:p-9">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-25"
            style={{ backgroundImage: `url(${CINEMA_IMAGES.neonTheater})` }}
          />
          <div aria-hidden="true" className="absolute inset-0 bg-[#050507]/80" />

          <div className="relative">
            <BrandLogo size="md" showTagline />
          </div>

          <div className="relative space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#383842] bg-[#111118] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFFFFF]">
              <AssetSvgIcon name="video" className="h-3.5 w-3.5 text-[#A78BFA]" />
              Up to 5 Private Seats
            </span>
            <h2 className="font-display text-2xl font-bold leading-snug text-[#FFFFFF] sm:text-3xl">
              One Movie.{' '}
              <span className="text-[#A78BFA]">Infinite Reactions.</span>
            </h2>
            <p className="text-xs leading-relaxed text-[#A1A1AA] sm:text-sm">
              Bring your friends together. Create private watch rooms, share videos and enjoy
              synchronized playback.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div className="mb-6">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#383842] bg-[#111118] text-[#A78BFA]">
              <AssetSvgIcon name="addfriend" className="h-5 w-5 text-[#A78BFA]" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#FFFFFF] sm:text-3xl">
              Claim your CINOVA pass
            </h1>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Join private watch rooms with friends and family.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/45 bg-[#1c090c] p-3.5 text-xs text-red-200 sm:text-sm"
            >
              <AssetSvgIcon name="info" className="mt-0.5 h-4 w-4 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && !error && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/45 bg-[#071f17] p-3.5 text-xs text-emerald-200 sm:text-sm"
            >
              <AssetSvgIcon name="done" className="h-4 w-4 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Full Name */}
            <div>
              <label
                htmlFor="register-full-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
              >
                Full Name
              </label>
              <div className="relative">
                <AssetSvgIcon
                  name="personsingle"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
                />
                <input
                  id="register-full-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  placeholder="Alex Mercer"
                  className={`h-11 w-full rounded-xl border bg-[#111118] pl-10 pr-4 text-sm text-[#FFFFFF] placeholder:text-[#71717A] transition-colors focus:outline-none ${
                    nameInvalid
                      ? 'border-red-500/60 focus:border-red-400'
                      : 'border-[#383842] focus:border-[#4B0082]'
                  }`}
                />
              </div>
              {nameInvalid && (
                <p className="mt-1 text-xs text-red-300">Please enter your full name.</p>
              )}
            </div>

            {/* Email Address */}
            <div>
              <label
                htmlFor="register-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
              >
                Email Address
              </label>
              <div className="relative">
                <AssetSvgIcon
                  name="mail"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
                />
                <input
                  id="register-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  placeholder="alex@example.com"
                  className={`h-11 w-full rounded-xl border bg-[#111118] pl-10 pr-4 text-sm text-[#FFFFFF] placeholder:text-[#71717A] transition-colors focus:outline-none ${
                    emailInvalid
                      ? 'border-red-500/60 focus:border-red-400'
                      : 'border-[#383842] focus:border-[#4B0082]'
                  }`}
                />
              </div>
              {emailInvalid && (
                <p className="mt-1 text-xs text-red-300">
                  Please enter a valid email address (e.g. alex@example.com).
                </p>
              )}
            </div>

            {/* Password & Confirm Password */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="register-password"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
                >
                  Password
                </label>
                <div className="relative">
                  <AssetSvgIcon
                    name="lock"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
                  />
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    placeholder="Minimum 6 characters"
                    className={`h-11 w-full rounded-xl border bg-[#111118] pl-10 pr-11 text-sm text-[#FFFFFF] placeholder:text-[#71717A] transition-colors focus:outline-none ${
                      passwordTooShort
                        ? 'border-red-500/60 focus:border-red-400'
                        : 'border-[#383842] focus:border-[#4B0082]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#0B0B10] hover:text-[#FFFFFF]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {password ? (
                  <div className="mt-2">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            strength.score >= step ? strength.barClass : 'bg-[#27272F]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className={`mt-1 text-[11px] font-medium ${strength.textClass}`}>
                      {strength.label}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[11px] text-[#71717A]">At least 6 characters</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="register-confirm-password"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <AssetSvgIcon
                    name="lock"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
                  />
                  <input
                    id="register-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                    placeholder="Re-enter password"
                    className={`h-11 w-full rounded-xl border bg-[#111118] pl-10 pr-11 text-sm text-[#FFFFFF] placeholder:text-[#71717A] transition-colors focus:outline-none ${
                      passwordsMismatch
                        ? 'border-red-500/60 focus:border-red-400'
                        : passwordsMatch
                        ? 'border-emerald-500/50 focus:border-emerald-400'
                        : 'border-[#383842] focus:border-[#4B0082]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-[#0B0B10] hover:text-[#FFFFFF]"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {passwordsMismatch && (
                  <p className="mt-1.5 text-[11px] font-medium text-red-300">
                    Passwords do not match.
                  </p>
                )}
                {passwordsMatch && (
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                    <AssetSvgIcon name="done" className="h-3 w-3 text-emerald-300" />
                    Passwords match
                  </p>
                )}
              </div>
            </div>

            {/* Avatar Preview + Modal Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#383842] bg-[#050507] p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#5A189A] bg-[#111118] text-xs font-bold text-[#FFFFFF]">
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={selectedAvatarMeta?.name || 'Selected avatar'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <AssetSvgIcon name="personsingle" className="h-5 w-5 text-[#A78BFA]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
                    <span>
                      {selectedAvatarMeta
                        ? `${selectedAvatarMeta.name} · ${selectedAvatarMeta.style}`
                        : 'Profile Avatar (Optional)'}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                    {avatar
                      ? 'Choose from 20 Gen-Z avatars or change anytime in Profile.'
                      : 'No avatar selected — your initials will be used instead.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#383842] bg-[#111118] px-3.5 py-2 text-xs font-bold text-[#FFFFFF] transition-colors hover:border-[#5A189A] hover:bg-[#5A189A]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>Choose Avatar</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#4B0082] py-3.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <AssetSvgIcon name="addfriend" className="h-4 w-4 text-[#FFFFFF]" />
                  <span>Create Account</span>
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#A1A1AA]">
            Already have an account?{' '}
            <Link
              to="/login"
              state={{ from: redirectTo }}
              className="font-semibold text-[#A78BFA] transition-colors hover:text-[#FFFFFF]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* Gen-Z Avatar Selection Modal */}
      {avatarModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setAvatarModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="register-avatar-modal-title"
            className="w-full max-w-2xl rounded-2xl border border-[#383842] bg-[#0B0B10] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#383842] pb-3.5">
              <div>
                <h2
                  id="register-avatar-modal-title"
                  className="font-display flex items-center gap-2 text-base font-bold text-[#FFFFFF] sm:text-lg"
                >
                  <Sparkles className="h-4 w-4 text-[#A78BFA]" />
                  Choose Your CINOVA Avatar
                </h2>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Pick from 20 Gen-Z avatars, hit Surprise Me, or leave blank to use initials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAvatarModalOpen(false)}
                aria-label="Close avatar picker"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#383842] bg-[#111118] text-[#A1A1AA] transition-colors hover:border-[#5A189A] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <AvatarPicker value={avatar} onChange={setAvatar} allowCustomUrl={false} />

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[#383842] pt-4">
              <button
                type="button"
                onClick={() => setAvatarModalOpen(false)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#4B0082] px-5 py-2 text-xs font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
