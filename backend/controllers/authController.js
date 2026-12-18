import bcrypt from 'bcryptjs';
import db from '../config/db.js';
import { formatUserPublic, signAuthToken } from '../utils/helpers.js';
import { forceDisconnectUserPresence } from '../services/presenceService.js';

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,32}$/;

export const register = async (req, res) => {
  try {
    const { name, email, password, avatar = null } = req.body || {};

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required.' });
    }
    if (!email || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'A valid email is required.' });
    }
    if (!password || String(password).length < 6) {
      return res
        .status(400)
        .json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [
      normalizedEmail,
    ]);
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ success: false, message: 'An account with this email already exists.' });
    }

    const cleanAvatar = avatar && String(avatar).trim() ? String(avatar).trim().slice(0, 500) : null;
    const hashedPassword = await bcrypt.hash(String(password), 10);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, avatar) VALUES (?, ?, ?, ?)',
      [name.trim(), normalizedEmail, hashedPassword, cleanAvatar]
    );

    const [rows] = await db.query(
      'SELECT id, name, email, avatar, is_active, created_at FROM users WHERE id = ?',
      [result.insertId]
    );
    const user = rows[0];
    const token = signAuthToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: formatUserPublic(user),
    });
  } catch (error) {
    console.error('[Auth] Register error:', error);
    return res.status(500).json({ success: false, message: 'Failed to register user.' });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [rows] = await db.query('SELECT * FROM users WHERE email = ? LIMIT 1', [
      normalizedEmail,
    ]);
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Account is deactivated.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: formatUserPublic(user),
    });
  } catch (error) {
    console.error('[Auth] Login error:', error);
    return res.status(500).json({ success: false, message: 'Failed to log in.' });
  }
};

export const logout = async (req, res) => {
  try {
    const io = req.app.get('io');
    if (req.user?.id) {
      await db.query(
        `UPDATE room_member_connections rmc
         JOIN room_members rm ON rm.id = rmc.room_member_id
         SET rmc.connection_status = 'disconnected',
             rmc.disconnected_at = NOW()
         WHERE rm.user_id = ? AND rmc.connection_status = 'connected'`,
        [req.user.id]
      );
      await forceDisconnectUserPresence(io, req.user.id);
    }

    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    console.error('[Auth] Logout error:', error);
    return res.status(500).json({ success: false, message: 'Logout failed.' });
  }
};

export const getMe = async (req, res) => {
  return res.json({
    success: true,
    user: formatUserPublic(req.user),
  });
};

export const updateProfile = async (req, res) => {
  try {
    const { name, username, avatar, bio, currentPassword, newPassword } = req.body || {};

    const [rows] = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updatedName = name !== undefined ? String(name).trim() : user.name;
    if (!updatedName) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
    }

    let updatedUsername = user.username || null;
    if (username !== undefined) {
      const cleaned = String(username || '').trim().toLowerCase().replace(/^@+/, '');
      if (!cleaned) {
        updatedUsername = null;
      } else {
        if (!USERNAME_REGEX.test(cleaned)) {
          return res.status(400).json({
            success: false,
            message: 'Username must be 3-32 characters and contain only letters, numbers, underscores, dots, or hyphens.',
          });
        }
        const [dup] = await db.query(
          'SELECT id FROM users WHERE LOWER(username) = ? AND id != ? LIMIT 1',
          [cleaned, req.user.id]
        );
        if (dup.length > 0) {
          return res.status(409).json({
            success: false,
            message: 'That username is already taken. Please choose another.',
          });
        }
        updatedUsername = cleaned;
      }
    }

    const updatedBio =
      bio !== undefined ? (String(bio || '').trim().slice(0, 280) || null) : (user.bio || null);

    const updatedAvatar =
      avatar !== undefined ? (avatar ? String(avatar).trim().slice(0, 500) : null) : user.avatar;

    // Update profile fields ONLY — never overwrite password unless explicitly requested
    await db.query(
      'UPDATE users SET name = ?, username = ?, avatar = ?, bio = ? WHERE id = ?',
      [updatedName.slice(0, 100), updatedUsername, updatedAvatar, updatedBio, req.user.id]
    );

    // Optional backwards-compatible password change ONLY if non-empty newPassword was explicitly supplied
    if (typeof newPassword === 'string' && newPassword.trim().length > 0) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password.',
        });
      }
      const isMatch = await bcrypt.compare(String(currentPassword), user.password);
      if (!isMatch) {
        return res
          .status(401)
          .json({ success: false, message: 'Current password is incorrect.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters.',
        });
      }
      const hashed = await bcrypt.hash(String(newPassword), 10);
      await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.user.id]);
    }

    const [updatedRows] = await db.query(
      'SELECT id, name, username, email, avatar, bio, is_active, last_seen_at, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    const updatedUser = updatedRows[0];

    return res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: formatUserPublic(updatedUser),
    });
  } catch (error) {
    console.error('[Auth] Update profile error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
      });
    }
    if (confirmPassword !== undefined && String(newPassword) !== String(confirmPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match.',
      });
    }

    const [rows] = await db.query('SELECT id, password FROM users WHERE id = ? LIMIT 1', [
      req.user.id,
    ]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(String(currentPassword), user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const hashed = await bcrypt.hash(String(newPassword), 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.user.id]);

    return res.json({
      success: true,
      message: 'Password changed successfully. Your session remains active.',
    });
  } catch (error) {
    console.error('[Auth] Change password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to change password.' });
  }
};

export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please choose an image file.' });
    }

    const publicUrl = `${req.protocol}://${req.get('host')}/uploads/avatars/${req.file.filename}`;
    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [publicUrl, req.user.id]);

    const [rows] = await db.query(
      'SELECT id, name, username, email, avatar, bio, is_active, last_seen_at, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    return res.json({
      success: true,
      message: 'Profile picture updated successfully.',
      avatarUrl: publicUrl,
      user: formatUserPublic(rows[0]),
    });
  } catch (error) {
    console.error('[Auth] Avatar upload error:', error);
    return res.status(500).json({ success: false, message: 'Failed to upload profile picture.' });
  }
};
