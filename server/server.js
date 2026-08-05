import http from 'http';
import app from './app.js';
import { config } from './config/config.js';
import { connectDB } from './database/db.js';
import { initSocket } from './sockets/socket.js';

const PORT = config.port || 3000;

const startServer = async () => {
  // 1. Connect to MongoDB
  await connectDB();

  // 2. Create HTTP server instance
  const httpServer = http.createServer(app);

  // 3. Initialize Socket.io
  initSocket(httpServer);

  // 4. Start listening
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`==================================================`);
    console.log(`🚀 [CrimeVision AI Server Running]`);
    console.log(`🌐 URL: http://0.0.0.0:${PORT}`);
    console.log(`⚙️ Environment: ${config.nodeEnv}`);
    console.log(`==================================================`);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (err) => {
    console.error('🔥 [Unhandled Promise Rejection]:', err);
  });

  // Handle uncaught exceptions
  process.on('uncaughtException', (err) => {
    console.error('🔥 [Uncaught Exception]:', err);
  });
};

startServer();
