import { useState } from 'react';
import { User, Save, KeyRound, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, getInitials } from '../utils/format';
import { CINEMA_IMAGES } from '../assets/images';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    setSaving(true);

    try {
      const payload = { name, avatar: avatar || null };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const { data } = await api.put('/auth/profile', payload);
      updateUser(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Profile settings saved successfully.');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Identity &amp;{' '}
            <span className="bg-gradient-to-r from-sky-300 to-blue-400 bg-clip-text text-transparent">
              Security
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Customize your CINOVA SyncWorld profile and credentials.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        {/* Identity Summary Pass Card */}
        <div className="glass-panel relative overflow-hidden rounded-3xl text-center md:col-span-5">
          {/* Electric lightning card cover */}
          <div className="relative h-24 overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-cover bg-center opacity-70"
              style={{ backgroundImage: `url(${CINEMA_IMAGES.electricLightning})` }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-transparent to-[#070f23]"
            />
          </div>

          <div className="-mt-11 px-6 pb-6">
            <div className="relative mx-auto flex h-22 w-22 items-center justify-center overflow-hidden rounded-full border-2 border-cyan-400/70 bg-gradient-to-br from-blue-600/40 to-cyan-500/30 text-2xl font-bold text-cyan-100 shadow-[0_0_28px_rgba(34,211,238,0.5)]">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                getInitials(user?.name)
              )}
            </div>
            <h2 className="font-display mt-4 text-xl font-bold text-white">{user?.name}</h2>
            <p className="mt-0.5 break-all text-xs text-slate-400">{user?.email}</p>
            <p className="font-cyber mt-3 inline-block rounded-full border border-cyan-400/35 bg-blue-950/60 px-3.5 py-1 text-xs font-bold text-cyan-300">
              BUDDY #{user?.id}
            </p>
            <div className="glass-inset mt-5 rounded-2xl p-3.5 text-xs text-slate-400">
              Member since
              <div className="mt-1 font-semibold text-slate-200">
                {formatDateTime(user?.created_at)}
              </div>
            </div>
            <button
              onClick={logout}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-blue-950/40 py-2.5 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Edit Form */}
        <form
          onSubmit={handleSave}
          className="glass-panel space-y-5 rounded-3xl p-6 sm:p-7 md:col-span-7"
        >
          {statusMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-blue-950/50 p-3.5 text-sm text-cyan-100">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-3.5 text-sm text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-4">
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-white">
              <User className="h-4 w-4 text-cyan-400" />
              Profile Details
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-electric w-full rounded-xl px-4 py-2.5 text-sm outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Avatar Image URL (Optional)
              </label>
              <input
                type="url"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="input-electric w-full rounded-xl px-4 py-2.5 text-sm placeholder-slate-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-4 border-t border-cyan-400/15 pt-5">
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-white">
              <KeyRound className="h-4 w-4 text-sky-400" />
              Change Password (Optional)
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Current Password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required only when changing password"
                className="input-electric w-full rounded-xl px-4 py-2.5 text-sm placeholder-slate-500 outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                New Password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="input-electric w-full rounded-xl px-4 py-2.5 text-sm placeholder-slate-500 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-electric-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
