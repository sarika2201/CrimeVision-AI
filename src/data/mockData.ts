import { IncidentAlert, RouteOption, ThreatPrediction, SafetyIndex } from '../types';

export const ASSET_IMAGES = {
  logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuBpjkFp9-B9pHhk4qS9Uuy_Ht4v_6_yVQeYhPb24QuopE5hbsLrGROWT4INHmeP25uMvvR4x4qDvK-WnJMl38sbNBeXd9VGxy3Lc_RzgzyLNoMgrUWv9R-Z807xAG9TBVpkwvZCh1BVRHWz7Ksw_FX9qTq4zHFKmpsBXGYvTkjhNOAPIpGfsagn08B_MnuM9EotfOhjuKBNE1nqQB-7T5HHsgbpcoUl8LAUDkOQm54FxhMqye_SpvhUgg",
  heroBg: "https://lh3.googleusercontent.com/aida-public/AB6AXuB--8BRa_nm4f_ZWugNPPFVejYTTCIzo1J9tV1rzfZjjNVzlfrZNflgu9RsH6vyGY7RlwIJv3Fbzq5CMVdbSMfV13_cX0ZZz0c2JQE38W-cvIX9UXGg3rR-DoWqLvnfvJpiYEwlk9vyc67jzuJ0TfuBEzuYB_9a8m-NoQOVgI2t6PyhmD1PTcwPp6JejWBBJVhN5dVhmraKyc0a7ZqTZ8qcjBG5CzC02GTiJ2-n74AzMUEG_7e5Nl9WYA",
  activeAreaScan: "https://lh3.googleusercontent.com/aida-public/AB6AXuBav-EAIbRXdkp8hElJ0QFWkjoX9iYyxQiUmFGYFPB-rR78feRAISrBfRD6fWNEVdYgl5c_V0SwVQhRnAFZlTkzWXnK8yjSnFUBCjUnrgTY8TaMiiML-a7S7ppDXCLTQ6TqNC7T24lbzD2ckg0Q9s-RQYhnY30JvDJXA1rXw6BRcoOcDw-nVOG_r3fKu4eXmunVKB1degvXSy8gWZ7veXoH7CvFCtPfwth2gNbrM2O56Oyq-KJpIR4sgg",
  liveHeatmap: "https://lh3.googleusercontent.com/aida-public/AB6AXuDskN5EUOsoBefEPBsBY_CrnMhmjJu8yfSRFD__QTEg94bRZAgDjHGeVPVkakyFaIlyZv64FWG7_U2b5X8pK3ewT7HL2l1ykOXWYTYzoWlmL5j0Ba8SKOh0uhq4g1gTCBIRsqt2uUaCEdMoAYQipxiOEOF-EAn6oAa6x12OzOFcFfOvteJFXX7O_BQ5lKZyuWeYTIWOHf9e71YCrHwsQZ881iwsXoUMcEgI_UZLtQAZ-fUb-nnu5qBZgw",
  satelliteMap: "https://lh3.googleusercontent.com/aida-public/AB6AXuCjHFRpDblLmmWffrQHF5GT7UkajcnJWvGSP4RNYVzhr3jlkE__HtJoLFL1ihiIlZiTNHtBM_faZ7AJxnFR-QU157zKMknfac0YeuKI1oT9cJ-5p3ywkqRpihFKxTYenhkgfe1IOsdjWKEhyo6uf1WUKvHKu_WspszVwhXw3KRAtVGWnkOLzt_TN43H2ih3nZgXIzXm970DN4T8UgxxuTxnyc4ZZMcjFPmUBFzmL3pmxxt6YY509Hg5Mg",
  safeRouteMap: "https://lh3.googleusercontent.com/aida-public/AB6AXuBzUuz4OGx-im6t3ijw2Z7ttUsHHxn2iFfe07oKmjAtDSD2gYI8kP4Ku0kvqt-x9YGapoFJQjmPmOjIBR6MtnF2Cx5I0P0hWVGL4PwETswviZvzNoLDHgkOP7cw1nywPKQeV9xzvSJbW7t402vqU9MzN_ijrde3JpqBUb-8OC6YRYWvPAMFYVSaEw6VEhZUnjt89VO4WcVRjic80FUknbGUwNGssxCvP4QIEhRxY1joKOu9YjnOuQ71Ww"
};

export const INITIAL_SAFETY_INDEX: SafetyIndex = {
  score: 82,
  statusText: 'Good',
  sector: 'Downtown District',
  lastUpdated: 'Just now'
};

export const INITIAL_ALERTS: IncidentAlert[] = [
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
    lng: -87.6270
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
    lng: -87.6190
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
    lng: -87.6310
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
    lng: -87.6165
  }
];


export const INITIAL_THREAT_PREDICTION: ThreatPrediction = {
  district: 'Downtown District',
  overallThreatScore: 94,
  confidenceLevel: 94,
  status: 'CRITICAL',
  summary: 'AI models indicate an imminent spike in localized disturbances based on intersecting temporal and spatial data vectors. High concentration expected around 2A-4A.',
  likeliestCrimeTypes: [
    { type: 'Vandalism', percentage: 65, colorClass: 'bg-red-500' },
    { type: 'Theft', percentage: 22, colorClass: 'bg-blue-400' },
    { type: 'Assault', percentage: 13, colorClass: 'bg-slate-400' }
  ],
  peakHours: [
    { hour: '12A', level: 20 },
    { hour: '1A', level: 30 },
    { hour: '2A', level: 80, isPeak: true },
    { hour: '3A', level: 95, isPeak: true },
    { hour: '4A', level: 60, isPeak: true },
    { hour: '5A', level: 25 },
    { hour: '6A', level: 15 }
  ],
  actionableIntelligence: [
    {
      id: 'act-1',
      type: 'patrol',
      title: 'Increase Tactical Patrols',
      description: 'Deploy additional mobile units to sectors Alpha and Gamma between 01:00 and 04:30. Likelihood of interception increases by 42%.',
      impactScore: '+42% Intercept',
      sector: 'Sectors Alpha & Gamma'
    },
    {
      id: 'act-2',
      type: 'infrastructure',
      title: 'Infrastructure Recommendation',
      description: 'Blindspot identified at 4th & Main. Immediate temporary CCTV installation required to monitor emerging congregation patterns.',
      impactScore: 'High Priority',
      sector: '4th & Main Street'
    }
  ]
};

export const INITIAL_ROUTES: RouteOption[] = [
  {
    id: 'route-a',
    name: 'Route A',
    tag: 'RECOMMENDED',
    durationMinutes: 18,
    distanceMiles: 1.2,
    safetyScore: 98,
    riskLevel: 'Minimal',
    highlights: ['Well Lit', 'High Patrol Area', 'CCTV Monitored'],
    pathCoords: [
      { x: 20, y: 80 },
      { x: 30, y: 70 },
      { x: 60, y: 65 },
      { x: 75, y: 45 },
      { x: 80, y: 10 }
    ]
  },
  {
    id: 'route-b',
    name: 'Route B',
    tag: 'FASTEST',
    durationMinutes: 12,
    distanceMiles: 0.9,
    safetyScore: 65,
    riskLevel: 'Moderate',
    highlights: ['Dimly Lit Areas'],
    warnings: ['Recent activity reported on 5th Ave'],
    pathCoords: [
      { x: 20, y: 80 },
      { x: 40, y: 60 },
      { x: 50, y: 40 },
      { x: 70, y: 30 },
      { x: 80, y: 10 }
    ]
  }
];
