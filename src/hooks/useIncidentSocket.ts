import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { IncidentAlert } from '../types';

export const useIncidentSocket = (
  sectorId?: string,
  onNewIncident?: (incident: IncidentAlert) => void,
  onIncidentUpdated?: (incident: IncidentAlert) => void,
) => {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Connect to Socket.io server
    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      if (sectorId) {
        socket.emit('join_sector', sectorId);
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('new_incident', (incident: IncidentAlert) => {
      if (onNewIncident) {
        onNewIncident(incident);
      }
    });

    socket.on('incident_updated', (incident: IncidentAlert) => {
      onIncidentUpdated?.(incident);
    });

    return () => {
      socket.disconnect();
    };
  }, [sectorId, onNewIncident, onIncidentUpdated]);

  return { isConnected, socket: socketRef.current };
};

export default useIncidentSocket;
