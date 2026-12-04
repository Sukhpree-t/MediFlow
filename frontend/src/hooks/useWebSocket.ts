import { useEffect, useState, useRef, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Bed, AuditLog } from '../types';

export type WsConnectionStatus = 'connecting' | 'connected' | 'disconnected';

interface UseWebSocketOptions {
  onBedUpdate?: (bed: Bed) => void;
  onAuditLog?: (log: AuditLog) => void;
  onReconnected?: () => void;
}

export const useWebSocket = ({ onBedUpdate, onAuditLog, onReconnected }: UseWebSocketOptions = {}) => {
  const [status, setStatus] = useState<WsConnectionStatus>('connecting');
  const [latency, setLatency] = useState<number>(38);
  const clientRef = useRef<Client | null>(null);
  const hasDisconnectedRef = useRef<boolean>(false);

  const onBedUpdateRef = useRef(onBedUpdate);
  const onAuditLogRef = useRef(onAuditLog);
  const onReconnectedRef = useRef(onReconnected);

  useEffect(() => {
    onBedUpdateRef.current = onBedUpdate;
    onAuditLogRef.current = onAuditLog;
    onReconnectedRef.current = onReconnected;
  }, [onBedUpdate, onAuditLog, onReconnected]);

  const connect = useCallback(() => {
    if (clientRef.current && clientRef.current.active) {
      try {
        clientRef.current.deactivate();
      } catch {
        // ignore
      }
    }

    const isVercel = typeof window !== 'undefined' && window.location.hostname.includes('vercel.app');
    const customWs = (import.meta as any).env?.VITE_WS_URL;

    if (isVercel && !customWs) {
      setStatus('disconnected');
      return;
    }

    setStatus((prev) => (prev === 'connected' ? 'connected' : 'connecting'));

    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const wsUrl =
      customWs ||
      (isHttps ? '/ws' : window.location.port === '5173' ? '/ws' : 'http://localhost:8080/ws');

    // Only surface ConnectionLostBanner if initial handshake takes longer than 8s
    const graceTimer = setTimeout(() => {
      setStatus((prev) => {
        if (prev === 'connecting') {
          hasDisconnectedRef.current = true;
          return 'disconnected';
        }
        return prev;
      });
    }, 8000);

    try {
      const socket = new SockJS(wsUrl, null, {
        transports: ['websocket', 'xhr-streaming', 'xhr-polling'],
      });

      const client = new Client({
        webSocketFactory: () => socket,
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
        onConnect: () => {
          clearTimeout(graceTimer);
          setStatus('connected');
          if (hasDisconnectedRef.current) {
            hasDisconnectedRef.current = false;
            onReconnectedRef.current?.();
          }

          client.subscribe('/topic/beds', (message) => {
            try {
              const bed: Bed = JSON.parse(message.body);
              onBedUpdateRef.current?.(bed);
            } catch (e) {
              console.error('Error parsing bed message:', e);
            }
          });

          client.subscribe('/topic/audit', (message) => {
            try {
              const audit: AuditLog = JSON.parse(message.body);
              if (audit.latencyMs) {
                setLatency(audit.latencyMs);
              }
              onAuditLogRef.current?.(audit);
            } catch (e) {
              console.error('Error parsing audit message:', e);
            }
          });
        },
        onDisconnect: () => {
          clearTimeout(graceTimer);
          hasDisconnectedRef.current = true;
          setStatus('disconnected');
        },
        onStompError: (frame) => {
          clearTimeout(graceTimer);
          console.warn('Broker error: ' + (frame.headers ? frame.headers['message'] : 'unknown'));
          hasDisconnectedRef.current = true;
          setStatus('disconnected');
        },
        onWebSocketClose: () => {
          clearTimeout(graceTimer);
          hasDisconnectedRef.current = true;
          setStatus('disconnected');
        },
      });

      client.activate();
      clientRef.current = client;
    } catch (err) {
      clearTimeout(graceTimer);
      console.warn('WebSocket connection not initialized:', err);
      hasDisconnectedRef.current = true;
      setStatus('disconnected');
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (clientRef.current && clientRef.current.active) {
        try {
          clientRef.current.deactivate();
        } catch {
          // ignore
        }
      }
    };
  }, [connect]);

  const reconnect = useCallback(() => {
    connect();
  }, [connect]);

  return {
    isConnected: status === 'connected',
    connectionStatus: status,
    latency,
    reconnect,
  };
};
