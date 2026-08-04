import { Server } from 'socket.io';

let io = null;

/**
 * Socket.io Server Setup & Realtime Event Dispatcher
 */
export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 [Socket.io Connected] Client ID: ${socket.id}`);

    // Join sector room
    socket.on('join_sector', (sectorId) => {
      socket.join(sectorId);
      console.log(`📍 Client ${socket.id} joined sector room: ${sectorId}`);
    });

    socket.on('disconnect', () => {
      console.log(`❌ [Socket.io Disconnected] Client ID: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io instance has not been initialized!');
  }
  return io;
};
