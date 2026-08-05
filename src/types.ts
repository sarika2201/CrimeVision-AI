export type ViewMode = 'home' | 'dashboard' | 'map' | 'reports' | 'alerts' | 'profile' | 'admin' | 'authority';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'citizen' | 'authority' | 'admin';
  jurisdiction?: string;
  authority?: string;
}

export interface IncidentAlert {
  id: string;
  title: string;
  category: 'Vandalism' | 'Theft' | 'Assault' | 'Robbery' | 'Burglary' | 'Suspicious Activity' | 'Traffic Hazard';
  severity: 'Critical' | 'High' | 'Moderate' | 'Low';
  location: string;
  distance: string;
  timestamp: string;
  description: string;
  status: 'Dispatched' | 'Investigating' | 'Resolved' | 'Monitoring';
  lat?: number;
  lng?: number;
  sector?: string;
  authority?: string;
  evidenceUrls?: string[];
}

export interface RouteOption {
  id: string;
  name: string;
  tag: 'RECOMMENDED' | 'FASTEST' | 'ALTERNATE' | 'PATROLLED' | 'CUSTOM';
  durationMinutes: number;
  distanceMiles: number;
  safetyScore: number; // 0-100
  riskLevel: 'Minimal' | 'Moderate' | 'High';
  highlights: string[];
  warnings?: string[];
  pathCoords: { x: number; y: number }[];
  /** Real-world Leaflet coordinates [[lat, lng], ...] */
  latLngCoords?: [number, number][];
}

export interface ThreatPrediction {
  district: string;
  overallThreatScore: number; // e.g. 94%
  confidenceLevel: number;
  status: 'CRITICAL' | 'ELEVATED' | 'NORMAL' | 'LOW';
  summary: string;
  likeliestCrimeTypes: { type: string; percentage: number; colorClass: string }[];
  peakHours: { hour: string; level: number; isPeak?: boolean }[];
  actionableIntelligence: {
    id: string;
    type: 'patrol' | 'infrastructure' | 'community' | 'curfew';
    title: string;
    description: string;
    impactScore: string;
    sector: string;
  }[];
}

export interface SafetyIndex {
  score: number; // e.g. 82
  statusText: 'Good' | 'Moderate' | 'Severe' | 'Excellent';
  sector: string;
  lastUpdated: string;
}

export interface UserReportInput {
  category: string;
  location: string;
  description: string;
  urgency: 'high' | 'medium' | 'low';
}
