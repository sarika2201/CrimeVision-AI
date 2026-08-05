import type { Request, Response } from 'express';
import { app } from '../server.ts';
import { connectDB } from '../server/database/db.js';

// Serverless functions can be reused between requests. Keep one connection
// attempt per warm function instance instead of opening MongoDB repeatedly.
let databaseConnection: Promise<boolean> | undefined;

export default async function handler(req: Request, res: Response) {
  databaseConnection ??= connectDB();
  await databaseConnection;
  return app(req, res);
}
