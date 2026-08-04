import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import Incident from '../models/Incident.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { broadcastNewIncident } from '../sockets/socket.js';
import { uploadToCloudinary } from '../lib/cloudinary.js';

const router = express.Router();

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

// Initial mock data for in-memory mode
let mockIncidents = [
  {
    id: 'alt-1',
    title: 'Recent Incident Nearby',
    category: 'Suspicious Activity',
    severity: 'High',
    location: '5th & Elm St',
    distance: '0.4 mi away',
    timestamp: '5 mins ago',
    description: 'Suspicious activity reported 0.4 miles away at 5th & Elm. Local units dispatched. Stay vigilant.',
    status: 'Dispatched',
    sector: 'Downtown Sector Alpha',
    lat: 41.8855,
    lng: -87.6270,
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    evidenceUrls: []
  },
  {
    id: 'alt-2',
    title: 'Robbery Cluster Vector',
    category: 'Robbery',
    severity: 'Critical',
    location: 'Broadway & 12th Ave',
    distance: '1.1 mi away',
    timestamp: '18 mins ago',
    description: 'Attempted robbery reported outside transit hub. Tactical unit B-18 en route. Avoid unlit alleys.',
    status: 'Investigating',
    sector: 'Central Transit Hub',
    lat: 41.8790,
    lng: -87.6190,
    createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    evidenceUrls: []
  },
  {
    id: 'alt-3',
    title: 'Vandalism Spree Intercepted',
    category: 'Vandalism',
    severity: 'Moderate',
    location: 'Industrial Park Way',
    distance: '2.3 mi away',
    timestamp: '42 mins ago',
    description: 'CCTV AI detected unauthorized taggers near Sector Gamma sub-station. Officers on scene.',
    status: 'Resolved',
    sector: 'Sector Gamma',
    lat: 41.8762,
    lng: -87.6310,
    createdAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
    evidenceUrls: []
  },
  {
    id: 'alt-4',
    title: 'Traffic Collision & Glass Debris',
    category: 'Traffic Hazard',
    severity: 'Low',
    location: 'McCormick Place North',
    distance: '3.0 mi away',
    timestamp: '1 hour ago',
    description: 'Minor fender bender causing lane slowdown. Patrol unit directing traffic.',
    status: 'Monitoring',
    sector: 'Lakeside South',
    lat: 41.8835,
    lng: -87.6165,
    createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    evidenceUrls: []
  }
];


const isDbConnected = () => mongoose.connection.readyState === 1 && Boolean(process.env.MONGO_URI);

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

      // Incidents are community-safety reports, so every authenticated user can see the same
      // approved feed. The `all` flag is retained for the admin console's explicit audit intent.
      const incidents = await Incident.find(query).sort({ createdAt: -1 });
      return res.json({ success: true, count: incidents.length, data: incidents });
    }

    // Fallback: In-memory filtering
    let results = [...mockIncidents];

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

    return res.json({ success: true, count: results.length, data: results });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/incidents
 * Creates a new incident report
 */
router.post('/', requireAuth, upload.array('photos', 4), async (req, res, next) => {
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
      userId: req.user.id,
      evidenceUrls: allEvidenceUrls,
      lat,
      lng,
      createdAt: new Date().toISOString()
    };

    mockIncidents.unshift(newMockIncident);

    broadcastNewIncident(newMockIncident);

    return res.status(201).json({
      success: true,
      message: 'Incident recorded successfully (in-memory mode)',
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
router.patch('/:id/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['Dispatched', 'Investigating', 'Resolved', 'Monitoring'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    if (isDbConnected()) {
      let updated = null;
      if (mongoose.Types.ObjectId.isValid(id)) {
        updated = await Incident.findByIdAndUpdate(id, { status }, { new: true });
      }
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Incident not found' });
      }
      return res.json({ success: true, data: updated });
    }

    // In-memory fallback
    const index = mockIncidents.findIndex(item => item.id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    mockIncidents[index].status = status;
    return res.json({ success: true, data: mockIncidents[index] });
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
      return res.json({ success: true, message: 'Incident deleted successfully', id });
    }

    // In-memory fallback
    const index = mockIncidents.findIndex(item => item.id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    mockIncidents.splice(index, 1);
    return res.json({ success: true, message: 'Incident deleted successfully', id });
  } catch (error) {
    next(error);
  }
});

export default router;
