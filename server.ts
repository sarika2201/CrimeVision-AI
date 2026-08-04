import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import app from "./server/app.js";
import { connectDB } from "./server/database/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Helper for Gemini AI Client with lazy initialization
function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("GEMINI_API_KEY is missing. Using fallback mock models.");
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "CrimeVision AI", timestamp: new Date().toISOString() });
});

// AI Crime Threat Prediction API
app.post("/api/predict", async (req, res) => {
  try {
    const { district = "Downtown District", timeframe = "Next 24 Hours" } = req.body || {};
    const ai = getGenAI();

    if (!ai) {
      return res.json({
        district,
        overallThreatScore: 94,
        confidenceLevel: 94,
        status: "CRITICAL",
        summary: `[Fallback Mode] AI models indicate an imminent spike in localized disturbances in ${district} for ${timeframe}.`,
        likeliestCrimeTypes: [
          { type: "Vandalism", percentage: 65, colorClass: "bg-red-500" },
          { type: "Theft", percentage: 22, colorClass: "bg-blue-400" },
          { type: "Assault", percentage: 13, colorClass: "bg-slate-400" },
        ],
        peakHours: [
          { hour: "12A", level: 20 },
          { hour: "1A", level: 30 },
          { hour: "2A", level: 80, isPeak: true },
          { hour: "3A", level: 95, isPeak: true },
          { hour: "4A", level: 60, isPeak: true },
          { hour: "5A", level: 25 },
          { hour: "6A", level: 15 },
        ],
        actionableIntelligence: [
          {
            id: "act-1",
            type: "patrol",
            title: "Increase Tactical Patrols",
            description: `Deploy additional mobile units to sectors Alpha and Gamma in ${district} between 01:00 and 04:30.`,
            impactScore: "+42% Intercept",
            sector: "Sectors Alpha & Gamma",
          },
          {
            id: "act-2",
            type: "infrastructure",
            title: "Infrastructure Recommendation",
            description: `Blindspot identified at 4th & Main. Immediate temporary CCTV installation required.`,
            impactScore: "High Priority",
            sector: "4th & Main Street",
          },
        ],
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: `Perform a tactical crime threat analysis and prediction for district "${district}" over "${timeframe}". Return json following schema.`,
      config: {
        systemInstruction: "You are CrimeVision AI's predictive crime intelligence system. Analyze spatial and temporal crime risk vectors and output realistic structured data.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            district: { type: Type.STRING },
            overallThreatScore: { type: Type.NUMBER, description: "0-100 score" },
            confidenceLevel: { type: Type.NUMBER, description: "0-100 percentage" },
            status: { type: Type.STRING, description: "CRITICAL, ELEVATED, NORMAL, or LOW" },
            summary: { type: Type.STRING },
            likeliestCrimeTypes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  percentage: { type: Type.NUMBER },
                  colorClass: { type: Type.STRING },
                },
                required: ["type", "percentage", "colorClass"],
              },
            },
            peakHours: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  hour: { type: Type.STRING },
                  level: { type: Type.NUMBER },
                  isPeak: { type: Type.BOOLEAN },
                },
                required: ["hour", "level"],
              },
            },
            actionableIntelligence: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  type: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  impactScore: { type: Type.STRING },
                  sector: { type: Type.STRING },
                },
                required: ["id", "type", "title", "description", "impactScore", "sector"],
              },
            },
          },
          required: ["district", "overallThreatScore", "confidenceLevel", "status", "summary", "likeliestCrimeTypes", "peakHours", "actionableIntelligence"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    res.json(parsed);
  } catch (error) {
    console.error("Error in /api/predict:", error);
    res.status(500).json({ error: "Failed to generate prediction analysis" });
  }
});

// AI Safe Route Optimization API
app.post("/api/saferoute", async (req, res) => {
  try {
    const { origin = "Current Location", destination = "Downtown Hub" } = req.body || {};
    const ai = getGenAI();

    if (!ai) {
      return res.json({
        analysisSummary: `Analyzing 1,204 data points between ${origin} and ${destination} including real-time incident reports, lighting conditions, and historical trends.`,
        routes: [
          {
            id: "route-a",
            name: "Route A",
            tag: "RECOMMENDED",
            durationMinutes: 18,
            distanceMiles: 1.2,
            safetyScore: 98,
            riskLevel: "Minimal",
            highlights: ["Well Lit", "High Patrol Area", "CCTV Monitored"],
            pathCoords: [{ x: 20, y: 80 }, { x: 30, y: 70 }, { x: 60, y: 65 }, { x: 75, y: 45 }, { x: 80, y: 10 }]
          },
          {
            id: "route-b",
            name: "Route B",
            tag: "FASTEST",
            durationMinutes: 12,
            distanceMiles: 0.9,
            safetyScore: 65,
            riskLevel: "Moderate",
            highlights: ["Dimly Lit Areas"],
            warnings: ["Recent activity reported on 5th Ave"],
            pathCoords: [{ x: 20, y: 80 }, { x: 40, y: 60 }, { x: 50, y: 40 }, { x: 70, y: 30 }, { x: 80, y: 10 }]
          }
        ]
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: `Calculate safe route options from "${origin}" to "${destination}". Provide 2 routes (Recommended Safe Route A vs. Fastest Route B) with realistic duration, mileage, safety scores, risk factors, and path coordinates.`,
      config: {
        systemInstruction: "You are CrimeVision AI's safe routing navigation engine. Generate accurate safety scores and route recommendations.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analysisSummary: { type: Type.STRING },
            routes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  tag: { type: Type.STRING },
                  durationMinutes: { type: Type.NUMBER },
                  distanceMiles: { type: Type.NUMBER },
                  safetyScore: { type: Type.NUMBER },
                  riskLevel: { type: Type.STRING },
                  highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                  warnings: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ["id", "name", "tag", "durationMinutes", "distanceMiles", "safetyScore", "riskLevel", "highlights"],
              }
            }
          },
          required: ["analysisSummary", "routes"]
        }
      }
    });

    const data = JSON.parse(response.text || "{}");
    // Add default coords if missing
    if (data.routes) {
      data.routes[0].pathCoords = [{ x: 20, y: 80 }, { x: 30, y: 70 }, { x: 60, y: 65 }, { x: 75, y: 45 }, { x: 80, y: 10 }];
      if (data.routes[1]) {
        data.routes[1].pathCoords = [{ x: 20, y: 80 }, { x: 40, y: 60 }, { x: 50, y: 40 }, { x: 70, y: 30 }, { x: 80, y: 10 }];
      }
    }
    res.json(data);
  } catch (error) {
    console.error("Error in /api/saferoute:", error);
    res.status(500).json({ error: "Failed to optimize route" });
  }
});

// AI Report Incident Analysis API
app.post("/api/analyze-report", async (req, res) => {
  try {
    const { category, location, description } = req.body || {};
    const ai = getGenAI();

    if (!ai) {
      return res.json({
        assessedCategory: category || "Suspicious Activity",
        assessedSeverity: "High",
        dispatchAction: "Units B-12 and B-14 dispatched to area.",
        guidance: "Stay inside well-lit premises and maintain visual distance.",
        incidentId: `INC-${Math.floor(1000 + Math.random() * 9000)}`
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: `Analyze this citizen incident report: Category: "${category}", Location: "${location}", Description: "${description}". Assess risk severity, generate immediate citizen safety guidance, dispatch alert text, and assign a unique incident reference ID.`,
      config: {
        systemInstruction: "You are CrimeVision AI's automated emergency report triage system. Return structured incident response data.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            assessedCategory: { type: Type.STRING },
            assessedSeverity: { type: Type.STRING, description: "Critical, High, Moderate, or Low" },
            dispatchAction: { type: Type.STRING },
            guidance: { type: Type.STRING },
            incidentId: { type: Type.STRING }
          },
          required: ["assessedCategory", "assessedSeverity", "dispatchAction", "guidance", "incidentId"]
        }
      }
    });

    res.json(JSON.parse(response.text || "{}"));
  } catch (error) {
    console.error("Error in /api/analyze-report:", error);
    res.status(500).json({ error: "Failed to process incident report" });
  }
});

// AI Safety Assistant / Chat Advisor
app.post("/api/chat-advisor", async (req, res) => {
  try {
    const { message } = req.body || {};
    const ai = getGenAI();

    if (!ai) {
      return res.json({
        reply: `[CrimeVision Tactical Advisor]: I am monitoring sector activity near your position. For suspicious behavior or emergencies, press the EMERGENCY SOS button immediately or request patrol dispatch.`
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: message,
      config: {
        systemInstruction: "You are CrimeVision AI Tactical Assistant. You provide helpful, calm, authoritative safety guidance for citizens and law enforcement officers.",
      }
    });

    res.json({ reply: response.text });
  } catch (error) {
    console.error("Error in /api/chat-advisor:", error);
    res.status(500).json({ error: "Tactical advisor unavailable" });
  }
});

async function startServer() {
  // Connect to MongoDB
  await connectDB();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CrimeVision AI Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
