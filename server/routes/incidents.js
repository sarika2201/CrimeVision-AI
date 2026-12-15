import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import Incident from '../models/Incident.js';
import jwt from 'jsonwebtoken';
import { config } from '../config/config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { broadcastIncidentDeleted, broadcastNewIncident, broadcastIncidentUpdate } from '../sockets/socket.js';
import { uploadToCloudinary } from '../lib/cloudinary.js';
import { createStoredIncident, deleteStoredIncident, listStoredIncidents, updateStoredIncident } from '../lib/incidentStore.js';

const router = express.Router();

const allowAnyUser = async (req, res, next) => {
  try {
    let token;
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret);
        req.user = { id: decoded.id, role: decoded.role || 'citizen' };
        return next();
      } catch (e) {}
    }

    req.user = { id: 'mock-citizen-1', role: 'citizen', name: 'Citizen Reporter' };
    next();
  } catch (err) {
    next(err);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype.startsWith('image/')) {
      callback(null, true);
      return;
    }
    callback(new Error('Only image files can be attached to an incident report.'));
  },
});

const isDbConnected = () => mongoose.connection.readyState === 1;

/**
 * GET /api/incidents
 * Query filters: sector, category, severity, startDate, endDate
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { sector, category, severity, startDate, endDate } = req.query;

    if (isDbConnected()) {
      const query = {};
      if (sector && sector !== 'All') {
        query.sector = { $regex: sector, $options: 'i' };
      }
      if (category && category !== 'All') {
        query.category = category;
      }
      if (severity && severity !== 'All') {
        query.severity = severity;
      }
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const incidents = await Incident.find(query).sort({ createdAt: -1 });
      return res.json({ success: true, persistent: true, databaseConnected: true, count: incidents.length, data: incidents });
    }

    let results = await listStoredIncidents();

    if (sector && sector !== 'All') {
      const secLower = sector.toLowerCase();
      results = results.filter(item => item.sector && item.sector.toLowerCase().includes(secLower));
    }
    if (category && category !== 'All') {
      results = results.filter(item => item.category === category);
    }
    if (severity && severity !== 'All') {
      results = results.filter(item => item.severity === severity);
    }
    if (startDate) {
      const startMs = new Date(startDate).getTime();
      results = results.filter(item => new Date(item.createdAt || 0).getTime() >= startMs);
    }
    if (endDate) {
      const endMs = new Date(endDate).getTime();
      results = results.filter(item => new Date(item.createdAt || 0).getTime() <= endMs);
    }

    return res.json({ success: true, persistent: false, databaseConnected: false, storage: 'file', count: results.length, data: results });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/incidents
 * Creates a new incident report
 */
router.post('/', allowAnyUser, upload.array('photos', 4), async (req, res, next) => {
  try {
    const {
      title,
      category,
      severity,
      location,
      distance = '0.1 mi away',
      timestamp = 'Just now',
      description,
      status = 'Dispatched',
      sector = 'Downtown Sector Alpha',
      authority = 'Community Safety Team',
      evidenceUrls = [],
      lat,
      lng
    } = req.body;

    if (!title || !description || !location) {
      return res.status(400).json({
        success: false,
        message: 'Missing required incident fields: title, description, and location are required.'
      });
    }

    const uploadedEvidenceUrls = await Promise.all(
      (req.files || []).map(async (file) => {
        const uploaded = await uploadToCloudinary(file.buffer, file.originalname);
        return uploaded.secure_url;
      })
    );
    const suppliedEvidenceUrls = Array.isArray(evidenceUrls)
      ? evidenceUrls
      : evidenceUrls ? [evidenceUrls] : [];
    const allEvidenceUrls = [...suppliedEvidenceUrls, ...uploadedEvidenceUrls];

    if (isDbConnected()) {
      const newIncident = await Incident.create({
        title,
        category: category || 'Suspicious Activity',
        severity: severity || 'Moderate',
        location,
        distance,
        timestamp,
        description,
        status,
        sector,
        authority,
        userId: mongoose.Types.ObjectId.isValid(req.user.id) ? req.user.id : undefined,
        evidenceUrls: allEvidenceUrls,
        lat,
        lng
      });

      broadcastNewIncident(newIncident);

      return res.status(201).json({
        success: true,
        message: 'Incident recorded successfully',
        data: newIncident
      });
    }

    // In-memory fallback
    const newMockIncident = {
      id: `alt-${Date.now()}`,
      title,
      category: category || 'Suspicious Activity',
      severity: severity || 'Moderate',
      location,
      distance,
      timestamp,
      description,
      status,
      sector,
      authority,
      userId: req.user.id,
      evidenceUrls: allEvidenceUrls,
      lat,
      lng,
      createdAt: new Date().toISOString()
    };

    await createStoredIncident(newMockIncident);

    broadcastNewIncident(newMockIncident);

    return res.status(201).json({
      success: true,
      message: 'Incident recorded successfully',
      data: newMockIncident
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/incidents/:id/status
 * Updates status of an incident
 */
router.patch('/:id/status', requireAuth, requireRole('authority', 'admin'), async (req, res, next) => {
  try {
    const allowedStatuses = ['Dispatched', 'Investigating', 'Resolved', 'Monitoring'];
    const allowedSeverities = ['Critical', 'High', 'Moderate', 'Low'];
    const { status, severity, verified } = req.body;
    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Choose a valid incident status.' });
    }
    if (severity !== undefined && !allowedSeverities.includes(severity)) {
      return res.status(400).json({ success: false, message: 'Choose a valid report priority.' });
    }
    if (verified !== undefined && typeof verified !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Verified flag must be a boolean.' });
    }
    if (status === undefined && severity === undefined && verified === undefined) {
      return res.status(400).json({ success: false, message: 'Provide a status, priority, or verification update.' });
    }

    if (isDbConnected()) {
      const incident = mongoose.Types.ObjectId.isValid(req.params.id)
        ? await Incident.findById(req.params.id)
        : null;
      if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });
      if (req.user.role === 'authority' && req.user.authority !== 'All Authorities' && incident.authority !== req.user.authority) {
        return res.status(403).json({ success: false, message: 'This report is assigned to another authority.' });
      }
      if (status !== undefined) incident.status = status;
      if (severity !== undefined) incident.severity = severity;
      if (verified !== undefined) {
        incident.verified = verified;
      } else if (status === 'Investigating' || status === 'Resolved') {
        incident.verified = true;
      }
      await incident.save();
      broadcastIncidentUpdate(incident);
      return res.json({ success: true, data: incident });
    }

    const incident = (await listStoredIncidents()).find((item) => item.id === req.params.id);
    if (!incident) return res.status(404).json({ success: false, message: 'Incident not found.' });
    if (req.user.role === 'authority' && req.user.authority !== 'All Authorities' && incident.authority !== req.user.authority) {
      return res.status(403).json({ success: false, message: 'This report is assigned to another authority.' });
    }
    const nextVerified =
      verified !== undefined
        ? verified
        : status === 'Investigating' || status === 'Resolved'
        ? true
        : undefined;
    const updatedIncident = await updateStoredIncident(req.params.id, {
      ...(status !== undefined ? { status } : {}),
      ...(severity !== undefined ? { severity } : {}),
      ...(nextVerified !== undefined ? { verified: nextVerified } : {}),
    });
    broadcastIncidentUpdate(updatedIncident);
    return res.json({ success: true, data: updatedIncident });
  } catch (error) {
    next(error);
  }
});

router.use((error, _req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ success: false, message: error.message });
  }
  if (error.message === 'Only image files can be attached to an incident report.') {
    return res.status(400).json({ success: false, message: error.message });
  }
  next(error);
});

/**
 * DELETE /api/incidents/:id
 * Deletes an incident by ID
 */
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { id } = req.params;

    if (isDbConnected()) {
      let deleted = null;
      if (mongoose.Types.ObjectId.isValid(id)) {
        deleted = await Incident.findByIdAndDelete(id);
      }
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Incident not found' });
      }
      broadcastIncidentDeleted(id);
      return res.json({ success: true, message: 'Incident deleted successfully', id });
    }

    // In-memory fallback
    const deleted = await deleteStoredIncident(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }
    broadcastIncidentDeleted(id);
    return res.json({ success: true, message: 'Incident deleted successfully', id });
  } catch (error) {
    next(error);
  }
});

export default router;
