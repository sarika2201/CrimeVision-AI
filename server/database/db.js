import mongoose from 'mongoose';
import { config } from '../config/config.js';

/**
 * MongoDB Database Connection Manager
 */
export const connectDB = async () => {
  try {
    const mongoUri = config.mongoUri;
    
    if (!mongoUri) {
      console.warn('⚠️ [MongoDB Warning] MONGO_URI is not defined in environment variables.');
      console.warn('ℹ️ Running server in standby database mode. Configure MONGO_URI in .env to enable persistent storage.');
      return false;
    }

    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log(`✅ [MongoDB Connected] Host: ${conn.connection.host}, Database: ${conn.connection.name}`);
    return true;
  } catch (error) {
    console.error(`❌ [MongoDB Connection Error] ${error.message}`);
    console.warn('ℹ️ Continuing server execution without active DB connection...');
    return false;
  }
};

export default connectDB;
