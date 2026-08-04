import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { connectDB } from '../database/db.js';

dotenv.config();

const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set before seeding an admin.');
  process.exit(1);
}

if (!(await connectDB())) {
  console.error('MongoDB is required to seed an admin account.');
  process.exit(1);
}

if (await User.exists({ email })) {
  console.log(`Admin seed skipped: ${email} already exists.`);
  process.exit(0);
}

await User.create({
  name: process.env.ADMIN_NAME || 'CrimeVision Administrator',
  email,
  passwordHash: await bcrypt.hash(password, 10),
  role: 'admin',
  jurisdiction: process.env.ADMIN_JURISDICTION || 'Central Metropolitan Sector',
});

console.log(`Admin account created for ${email}.`);
process.exit(0);
