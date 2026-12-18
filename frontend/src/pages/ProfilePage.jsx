import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Save,
  Sparkles,
} from 'lucide-react';
import AssetSvgIcon from '../components/AssetSvgIcon';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, getInitials } from '../utils/format';
import { copyToClipboard } from '../utils/clipboard';
import AvatarPicker from '../components/AvatarPicker';
import LogoutConfirmModal from '../components/LogoutConfirmModal';

function PasswordInput({
  id,
  label,
  value,
  onChange,
  visible,
  onToggleVisible,
  placeholder,
  autoComplete,
  errorText = '',
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={`w-full rounded-xl border bg-[#050507] py-2.5 pl-4 pr-11 text-sm text-[#FFFFFF] placeholder:text-white/35 transition-colors focus:outline-none ${
            errorText
              ? 'border-red-500/60 focus:border-red-400'
              : 'border-[#383842] focus:border-[#A78BFA]'
          }`}
        />
        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#FFFFFF]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {errorText && <p className="mt-1.5 text-xs text-red-300">{errorText}</p>}
    </div>
  );
}

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const savingRef = useRef(false);

  useEffect(() => {
    setName(user?.name || '');
    setAvatar(user?.avatar || '');
  }, [user?.name, user?.avatar]);

  const closeLogoutModal = useCallback(() => {
    setLogoutModalOpen(false);
  }, []);

  const handleCopyBuddyId = async () => {
    if (!user?.id) return;
    const ok = await copyToClipboard(`#${user.id}`);
    if (ok) {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  // Client-side validation aligned cleanly with backend requirements
  const trimmedName = name.trim();
  const isNameEmpty = trimmedName.length === 0;
  const isChangingPassword = Boolean(currentPassword || newPassword || confirmPassword);
  const newPasswordTooShort = newPassword.length > 0 && newPassword.length < 6;
  const passwordsMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  const hasChanges = useMemo(() => {
    const nameChanged = trimmedName !== String(user?.name || '').trim();
    const avatarChanged = (avatar || '') !== (user?.avatar || '');
    return nameChanged || avatarChanged || isChangingPassword;
  }, [trimmedName, user?.name, user?.avatar, avatar, isChangingPassword]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (savingRef.current || !hasChanges) return;

    setStatusMsg('');
    setErrorMsg('');

    if (isNameEmpty) {
      setErrorMsg('Display name cannot be empty.');
      return;
    }

    if (newPassword || confirmPassword || currentPassword) {
      if (!newPassword) {
        setErrorMsg('Enter a new password (minimum 6 characters) or clear password fields.');
        return;
      }
      if (!currentPassword) {
        setErrorMsg('Current password is required to set a new password.');
        return;
      }
      if (newPassword.length < 6) {
        setErrorMsg('New password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg('New password and confirmation do not match.');
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);

    try {
      const payload = { name: trimmedName, avatar: avatar || null };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const { data } = await api.put('/auth/profile', payload);
      updateUser(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setStatusMsg('Profile settings saved successfully.');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const previewAvatar = avatar || '';
  const previewInitials = getInitials(name || user?.name);

  return (
    <div className="min-h-full overflow-x-clip bg-[#050507] text-[#FFFFFF]">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        {/* Page Header */}
        <header className="mb-7 rounded-2xl border border-[#383842] bg-[#0B0B10] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#383842] bg-[#111118] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#A78BFA]">
                <AssetSvgIcon name="shield" className="h-3.5 w-3.5 text-[#A78BFA]" />
                Account Identity &amp; Security Center
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#FFFFFF] sm:text-3xl">
                Identity &amp; <span className="text-[#A78BFA]">Security</span>
              </h1>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Manage your public watch-party identity, avatar appearance, and account security.
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 md:grid-cols-12 md:items-start">
          {/* Profile Summary Card (Left Column) */}
          <aside className="rounded-2xl border border-[#383842] bg-[#0B0B10] p-6 text-center md:col-span-5 lg:col-span-4">
            <div className="relative mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-[#A78BFA] bg-[#111118] text-2xl font-bold text-[#FFFFFF]">
              {previewAvatar ? (
                <img
                  src={previewAvatar}
                  alt={name || user?.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                previewInitials
              )}
            </div>

            <h2 className="font-display mt-4 truncate text-xl font-bold text-[#FFFFFF]">
              {user?.name}
            </h2>
            <p className="mt-0.5 break-all text-xs text-[#A1A1AA]">{user?.email}</p>

            {user?.is_active !== undefined && (
              <div className="mt-3 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#383842] bg-[#111118] px-3 py-1 text-[11px] font-semibold text-[#FFFFFF]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      user.is_active ? 'bg-emerald-400' : 'bg-[#A1A1AA]'
                    }`}
                  />
                  {user.is_active ? 'Active Account' : 'Inactive Account'}
                </span>
              </div>
            )}

            {/* Prominent Copyable Buddy ID */}
            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#383842] bg-[#111118] px-4 py-3 text-left">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Your Buddy ID
                </p>
                <p className="font-mono mt-0.5 text-sm font-bold text-[#FFFFFF]">#{user?.id}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyBuddyId}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  copiedId
                    ? 'border-emerald-500/40 bg-[#071f17] text-emerald-300'
                    : 'border-[#383842] bg-[#050507] text-[#FFFFFF] hover:border-[#5A189A] hover:bg-[#5A189A]'
                }`}
              >
                {copiedId ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <AssetSvgIcon name="copy" className="h-3.5 w-3.5 text-[#FFFFFF]" />
                    Copy
                  </>
                )}
              </button>
            </div>

            {/* Member Since */}
            <div className="mt-3 rounded-xl border border-[#383842] bg-[#050507] px-4 py-3 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Member Since
              </p>
              <p className="mt-1 text-xs font-semibold text-[#FFFFFF]">
                {formatDateTime(user?.created_at)}
              </p>
            </div>

            {/* Existing Logout Confirmation Flow */}
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#383842] bg-[#111118] py-2.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#4B0082] hover:bg-[#4B0082]"
            >
              <AssetSvgIcon name="logout" className="h-3.5 w-3.5 text-[#FFFFFF]" />
              Sign Out
            </button>
          </aside>

          {/* Profile Details & Security Form (Right Column) */}
          <form onSubmit={handleSave} className="space-y-6 md:col-span-7 lg:col-span-8">
            {statusMsg && (
              <div
                role="status"
                className="flex items-center gap-2.5 rounded-xl border border-[#383842] bg-[#111118] p-3.5 text-sm text-[#FFFFFF]"
              >
                <AssetSvgIcon name="done" className="h-4 w-4 text-[#A78BFA]" />
                <span>{statusMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-red-500/45 bg-[#1c090c] p-3.5 text-sm text-red-200"
              >
                <AssetSvgIcon name="info" className="h-4 w-4 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Section 1: Profile Details */}
            <section className="space-y-5 rounded-2xl border border-[#383842] bg-[#0B0B10] p-5 sm:p-6">
              <div className="border-b border-[#383842] pb-3.5">
                <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#FFFFFF]">
                  <AssetSvgIcon name="personsingle" className="h-4 w-4 text-[#A78BFA]" />
                  Profile Details
                </h3>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Customize how friends see you inside Watch Rooms and Squad invites.
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="profile-display-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Display Name
                  </label>
                  <span className="font-mono text-[11px] text-[#A1A1AA]">
                    {name.length} / 100
                  </span>
                </div>
                <input
                  id="profile-display-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter your display name"
                  className={`w-full rounded-xl border bg-[#050507] px-4 py-2.5 text-sm text-[#FFFFFF] placeholder:text-white/35 transition-colors focus:outline-none ${
                    isNameEmpty
                      ? 'border-red-500/60 focus:border-red-400'
                      : 'border-[#383842] focus:border-[#A78BFA]'
                  }`}
                />
                {isNameEmpty && (
                  <p className="mt-1.5 text-xs text-red-300">Display name is required.</p>
                )}
              </div>

              <div>
                <label className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
                  Profile Avatar
                </label>
                <AvatarPicker value={avatar} onChange={setAvatar} />
              </div>
            </section>

            {/* Section 2: Security (Visually Separated) */}
            <section className="space-y-4 rounded-2xl border border-[#383842] bg-[#0B0B10] p-5 sm:p-6">
              <div className="border-b border-[#383842] pb-3.5">
                <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#FFFFFF]">
                  <AssetSvgIcon name="key" className="h-4 w-4 text-[#A78BFA]" />
                  Security &amp; Password
                </h3>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  Optional — fill in these fields only if you want to change your password.
                </p>
              </div>

              <PasswordInput
                id="profile-current-password"
                label="Current Password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                visible={showCurrentPassword}
                onToggleVisible={() => setShowCurrentPassword((v) => !v)}
                placeholder="Enter your current password"
                autoComplete="current-password"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <PasswordInput
                  id="profile-new-password"
                  label="New Password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  visible={showNewPassword}
                  onToggleVisible={() => setShowNewPassword((v) => !v)}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  errorText={
                    newPasswordTooShort ? 'Password must be at least 6 characters.' : ''
                  }
                />

                <PasswordInput
                  id="profile-confirm-password"
                  label="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  visible={showConfirmPassword}
                  onToggleVisible={() => setShowConfirmPassword((v) => !v)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  errorText={passwordsMismatch ? 'Passwords do not match.' : ''}
                />
              </div>
            </section>

            {/* Save Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#383842] bg-[#0B0B10] px-5 py-4">
              <p className="text-xs text-[#A1A1AA]">
                {hasChanges
                  ? 'You have unsaved profile or security changes.'
                  : 'All profile settings are up to date.'}
              </p>

              <button
                type="submit"
                disabled={!hasChanges || saving || isNameEmpty}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#4B0082] px-6 py-3 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <LogoutConfirmModal
        open={logoutModalOpen}
        onCancel={closeLogoutModal}
        onConfirm={logout}
      />
    </div>
  );
}
