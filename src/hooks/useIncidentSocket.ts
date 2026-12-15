import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { IncidentAlert } from '../types';
import { API_BASE_URL, API_CONFIGURATION_ERROR } from '../utils/api';

export const useIncidentSocket = (
  sectorId?: string,
  onNewIncident?: (incident: IncidentAlert) => void,
  onIncidentUpdated?: (incident: IncidentAlert) => void,
  onIncidentDeleted?: (id: string) => void,
) => {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (API_CONFIGURATION_ERROR) return;

    // Connect to Socket.io server
    const socket = io(API_BASE_URL || undefined, {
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

    socket.on('incident_deleted', ({ id }: { id: string }) => {
      onIncidentDeleted?.(id);
    });

    return () => {
      socket.disconnect();
    };
  }, [sectorId, onNewIncident, onIncidentUpdated, onIncidentDeleted]);

  return { isConnected, socket: socketRef.current };
};

export default useIncidentSocket;
