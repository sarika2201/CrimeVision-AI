import { existsSync } from 'node:fs';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { PUBLIC_DEMO_ACCOUNT } from '../../shared/demoAccount.js';

const defaultEnvPath = existsSync('.env') ? '.env' : 'server/.env';
dotenv.config({ path: process.env.ENV_FILE || defaultEnvPath, quiet: true });

const demoUsers = [
  PUBLIC_DEMO_ACCOUNT,
  {
    name: 'Authority Response Coordinator',
    email: 'authority@crimevision.ai',
    password: process.env.DEMO_AUTHORITY_PASSWORD,
    role: 'authority',
    authority: 'All Authorities',
    jurisdiction: 'Central Metropolitan Sector',
  },
  {
    name: 'Admin Alex Morgan',
    email: 'admin@crimevision.ai',
    password: process.env.DEMO_ADMIN_PASSWORD,
    role: 'admin',
    jurisdiction: 'Central Metropolitan Sector',
  },
];

const privateDemoUsers = demoUsers.filter((user) => user.email !== PUBLIC_DEMO_ACCOUNT.email && user.password);
const invalidPassword = privateDemoUsers.find((user) => typeof user.password !== 'string' || user.password.length < 10);
if (invalidPassword) {
  console.error(`Set ${invalidPassword.role.toUpperCase()} demo password in the environment (minimum 10 characters).`);
  process.exit(1);
}
if (privateDemoUsers.length && process.env.DEMO_SANDBOX !== 'true') {
  console.error('Set DEMO_SANDBOX=true before seeding public authority/admin demo accounts.');
  process.exit(1);
}

const { default: User } = await import('../models/User.js');
const { connectDB } = await import('../database/db.js');

if (!(await connectDB())) {
  console.error('MongoDB connection is required; no demo accounts were changed.');
  process.exit(1);
}

const demoDatabaseName = process.env.DEMO_DATABASE_NAME?.trim();
if (privateDemoUsers.length && (
  !demoDatabaseName ||
  !/(staging|demo)/i.test(demoDatabaseName) ||
  mongoose.connection.name !== demoDatabaseName
)) {
  console.error('DEMO_DATABASE_NAME must name and match a separate staging/demo database; no accounts were changed.');
  await mongoose.disconnect();
  process.exit(1);
}

let created = 0;
let preserved = 0;

for (const { password, ...account } of demoUsers.filter((user) => user.password)) {
  const email = account.email.toLowerCase();
  if (await User.exists({ email })) {
    preserved += 1;
    console.log(`Existing account preserved: ${email}`);
    continue;
  }

  try {
    await User.create({
      ...account,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    created += 1;
    console.log(`Demo account created: ${email}`);
  } catch (error) {
    if (error?.code === 11000) {
      preserved += 1;
      console.log(`Account created concurrently and preserved: ${email}`);
      continue;
    }
    throw error;
  }
}

console.log(`Demo account seeding complete. Created: ${created}; preserved: ${preserved}.`);
process.exit(0);
