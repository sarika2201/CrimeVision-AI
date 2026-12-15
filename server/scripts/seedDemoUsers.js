import { existsSync } from 'node:fs';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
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

const invalidPassword = demoUsers.find((user) =>
  user.email !== PUBLIC_DEMO_ACCOUNT.email &&
  (typeof user.password !== 'string' || user.password.length < 10)
);
if (invalidPassword) {
  console.error(`Set ${invalidPassword.role.toUpperCase()} demo password in the environment (minimum 10 characters).`);
  process.exit(1);
}

const { default: User } = await import('../models/User.js');
const { connectDB } = await import('../database/db.js');

if (!(await connectDB())) {
  console.error('MongoDB connection is required; no demo accounts were changed.');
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
