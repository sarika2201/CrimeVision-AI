import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { errorHandler } from './middleware/errorHandler.js';

import incidentsRouter from './routes/incidents.js';
import authRouter from './routes/auth.js';
import aiRouter from './routes/ai.js';

const app = express();

// Security Middleware
app.use(
  helmet({
    contentSecurityPolicy: false, // Disable CSP headers for iframe rendering compatibility
    crossOriginEmbedderPolicy: false,
  })
);

// CORS Middleware
app.use(
  cors({
    origin: (origin, callback) => callback(null, true),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

// Logging Middleware
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Request Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Auth, Incidents & AI API Routes
app.use('/api/auth', authRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api', aiRouter);

// Base API Health Check Route
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'CrimeVision AI API Server is operational',
    data: {
      status: 'UP',
      system: 'CrimeVision AI - Smart Crime Prediction & Analysis System',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      persistent: mongoose.connection.readyState === 1,
      timestamp: new Date().toISOString(),
    },
  });
});

// API Routes Stubs (Modules to be attached in subsequent turns)
app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to CrimeVision AI RESTful API Gateway',
    data: {
      documentation: 'https://github.com/crimevision/api-docs',
      status: 'Active',
    },
  });
});

// Central Error Handler
app.use(errorHandler);

export default app;
