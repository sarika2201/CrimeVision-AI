import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { config } from '../config/config.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const isDbConnected = () => mongoose.connection.readyState === 1;
const sessionCookieOptions = {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: process.env.NODE_ENV === 'production',
};

// Development-only fallback accounts keep the app demoable without MongoDB.
const mockUsers = [
  { id: 'mock-citizen-1', name: 'Citizen Jane Doe', email: 'citizen@crimevision.ai', passwordHash: bcrypt.hashSync('password123', 10), role: 'citizen' },
  { id: 'mock-authority-1', name: 'Authority Response Coordinator', email: 'authority@crimevision.ai', passwordHash: bcrypt.hashSync('password123', 10), role: 'authority', authority: 'All Authorities', jurisdiction: 'Central Metropolitan Sector' },
  { id: 'mock-community-1', name: 'Community Response Team', email: 'community@crimevision.ai', passwordHash: bcrypt.hashSync('password123', 10), role: 'authority', authority: 'Community Safety Team', jurisdiction: 'Central Metropolitan Sector' },
  { id: 'mock-traffic-1', name: 'Traffic Response Team', email: 'traffic@crimevision.ai', passwordHash: bcrypt.hashSync('password123', 10), role: 'authority', authority: 'Traffic Department', jurisdiction: 'Central Metropolitan Sector' },
  { id: 'mock-fire-1', name: 'Fire Response Team', email: 'fire@crimevision.ai', passwordHash: bcrypt.hashSync('password123', 10), role: 'authority', authority: 'Fire Department', jurisdiction: 'Central Metropolitan Sector' },
  { id: 'mock-admin-1', name: 'Admin Alex Morgan', email: 'admin@crimevision.ai', passwordHash: bcrypt.hashSync('password123', 10), role: 'admin', jurisdiction: 'Central Metropolitan Sector' },
];

const sanitizeUser = (user) => ({
  id: (user.id || user._id).toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  jurisdiction: user.jurisdiction,
  authority: user.authority,
});

const setSession = (user, statusCode, res) => {
  const token = jwt.sign(
    { id: (user.id || user._id).toString(), role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpire || '7d' },
  );
  return res
    .status(statusCode)
    .cookie('token', token, {
      ...sessionCookieOptions,
      maxAge: (config.cookieExpire || 7) * 24 * 60 * 60 * 1000,
    })
    .json({ success: true, user: sanitizeUser(user) });
};

router.post('/signup', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    const normalizedEmail = email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(password, 10);

    if (isDbConnected()) {
      if (await User.exists({ email: normalizedEmail })) {
        return res.status(409).json({ success: false, message: 'An account with that email already exists.' });
      }
      // Public registration never accepts a role: every signup is a citizen.
      const user = await User.create({ name, email: normalizedEmail, passwordHash, role: 'citizen' });
      return setSession(user, 201, res);
    }

    if (mockUsers.some((user) => user.email === normalizedEmail)) {
      return res.status(409).json({ success: false, message: 'An account with that email already exists.' });
    }
    const user = { id: `mock-citizen-${Date.now()}`, name, email: normalizedEmail, passwordHash, role: 'citizen' };
    mockUsers.push(user);
    return setSession(user, 201, res);
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password are required.' });
    const normalizedEmail = email.toLowerCase().trim();
    const user = isDbConnected()
      ? await User.findOne({ email: normalizedEmail }).select('+passwordHash')
      : mockUsers.find((candidate) => candidate.email === normalizedEmail);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    return setSession(user, 200, res);
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('token', sessionCookieOptions);
  return res.json({ success: true });
});

router.get('/me', requireAuth, (req, res) => res.json({ success: true, user: sanitizeUser(req.user) }));

export default router;
