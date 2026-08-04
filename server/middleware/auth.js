import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { config } from '../config/config.js';
import User from '../models/User.js';

export const requireAuth = async (req, res, next) => {
  try {
    let token;

    // Cookie auth is the production path. Authorization is accepted for API tooling only.
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    // 2. Check if token exists
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to access this route. Please log in.',
      });
    }

    try {
      // 3. Verify token
      const decoded = jwt.verify(token, config.jwtSecret);

      // 4. Attach user to req
      const isDbConnected = mongoose.connection.readyState === 1 && Boolean(process.env.MONGO_URI);
      if (isDbConnected) {
        const user = await User.findById(decoded.id).select('-passwordHash');
        if (user) {
          req.user = user;
          return next();
        }
      }

      // Development-only identities for the no-Mongo demo accounts issued by auth.js.
      const mockIdentity = decoded.id === 'mock-admin-1'
        ? { name: 'Admin Alex Morgan', email: 'admin@crimevision.ai', jurisdiction: 'Central Metropolitan Sector' }
        : decoded.id === 'mock-citizen-1'
          ? { name: 'Citizen Jane Doe', email: 'citizen@crimevision.ai' }
          : { name: 'Demo Citizen', email: '' };
      req.user = {
        id: decoded.id,
        email: mockIdentity.email,
        role: decoded.role || 'citizen',
        name: mockIdentity.name,
        jurisdiction: mockIdentity.jurisdiction,
      };
      return next();
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, token validation failed.',
      });
    }
  } catch (error) {
    next(error);
  }
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'You do not have permission for this action.' });
  }
  next();
};

// Backwards-compatible alias for routes that still import protect.
export const protect = requireAuth;
export default requireAuth;
