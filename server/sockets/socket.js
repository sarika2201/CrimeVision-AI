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
  return io;
};

/**
 * Broadcasts a new incident event to sector room and global clients
 */
export const broadcastNewIncident = (incident) => {
  if (!io) {
    console.warn('⚠️ Cannot broadcast incident: Socket.io is not initialized.');
    return;
  }

  const sector = incident.sector || 'Downtown Sector Alpha';
  console.log(`📡 [Socket.io Broadcast] Emitting 'new_incident' to sector '${sector}' and global room.`);
  
  // Broadcast to sector-specific room
  io.to(sector).emit('new_incident', incident);
  
  // Broadcast to global clients
  io.emit('new_incident', incident);
};

export const broadcastIncidentUpdate = (incident) => {
  if (!io) return;
  io.emit('incident_updated', incident);
};

export const broadcastIncidentDeleted = (id) => {
  if (!io) return;
  io.emit('incident_deleted', { id });
};

export default { initSocket, getIO, broadcastNewIncident, broadcastIncidentUpdate, broadcastIncidentDeleted };
