import bcrypt from 'bcryptjs';
import db from '../config/db.js';
import { formatUserPublic, signAuthToken } from '../utils/helpers.js';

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
    if (io && req.user?.id) {
      // Mark any active socket connections for this user as disconnected
      await db.query(
        `UPDATE room_member_connections rmc
         JOIN room_members rm ON rm.id = rmc.room_member_id
         SET rmc.connection_status = 'disconnected',
             rmc.disconnected_at = NOW()
         WHERE rm.user_id = ? AND rmc.connection_status = 'connected'`,
        [req.user.id]
      );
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
    const { name, avatar, currentPassword, newPassword } = req.body || {};

    const [rows] = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updatedName = name !== undefined ? String(name).trim() : user.name;
    if (!updatedName) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
    }

    const updatedAvatar =
      avatar !== undefined ? (avatar ? String(avatar).trim() : null) : user.avatar;
    let updatedPassword = user.password;

    if (newPassword) {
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
      updatedPassword = await bcrypt.hash(String(newPassword), 10);
    }

    await db.query(
      'UPDATE users SET name = ?, avatar = ?, password = ? WHERE id = ?',
      [updatedName, updatedAvatar, updatedPassword, req.user.id]
    );

    const [updatedRows] = await db.query(
      'SELECT id, name, email, avatar, is_active, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    return res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: formatUserPublic(updatedRows[0]),
    });
  } catch (error) {
    console.error('[Auth] Update profile error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};
