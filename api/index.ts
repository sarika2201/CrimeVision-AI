import type { Request, Response } from "express";
import app from "../server/app.js";
import { connectDB } from "../server/database/db.js";

// Reuse the database connection between serverless invocations.
let databaseConnection: Promise<boolean> | undefined;

export default async function handler(req: Request, res: Response) {
  databaseConnection ??= connectDB();
  await databaseConnection;
  return app(req, res);
}
