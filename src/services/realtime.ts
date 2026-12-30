import type { LobbyPlayer, PublicRoomState } from '../types';

const POLL_INTERVAL_MS = 1000;

export async function checkOnlineBackendAvailable(): Promise<boolean> {
  try {
    const res = await fetch('/api/rooms?health=1', { cache: 'no-store' });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export type ControllerAction =
  | { type: 'player:join'; player: LobbyPlayer }
  | { type: 'player:select_position'; playerId: string; position: number }
  | { type: 'player:confirm_turn'; playerId: string }
  | { type: 'player:steal'; playerId: string; position: number }
  | { type: 'player:cancel_steal'; playerId: string }
  | { type: 'player:request_sync'; playerId: string };

export interface RoomBroadcastPayload {
  roomState?: PublicRoomState | null;
  lobbyPlayers?: LobbyPlayer[];
}

export interface RoomConnection {
  roomCode: string;
  sendState: (payload: RoomBroadcastPayload) => void;
  sendAction: (action: ControllerAction) => void;
  close: () => void;
}

interface RoomPollResponse {
  code: string;
  roomState: PublicRoomState | null;
  lobbyPlayers: LobbyPlayer[];
  version: number;
  actions?: Array<{ id: number; action: ControllerAction }>;
  error?: string;
}

export function connectToRoom(
  rawCode: string,
  options: {
    role: 'host' | 'player';
    onState?: (payload: RoomBroadcastPayload) => void;
    onAction?: (action: ControllerAction) => void;
    onStatus?: (
      status: 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR',
      message?: string
    ) => void;
  }
): RoomConnection {
  const roomCode = rawCode.trim().toUpperCase();
  let closed = false;
  let pollTimer: number | null = null;
  let inFlight = false;
  let lastActionId = 0;
  let lastVersion = -1;

  // Serialize Host PUT updates so latest state always wins cleanly
  let pendingState: RoomBroadcastPayload | null = null;
  let sendingState = false;

  const flushState = async () => {
    if (sendingState || closed) return;
    sendingState = true;
    try {
      while (pendingState && !closed) {
        const nextPayload = pendingState;
        pendingState = null;
        await fetch('/api/rooms', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: roomCode,
            roomState: nextPayload.roomState ?? null,
            lobbyPlayers: nextPayload.lobbyPlayers ?? [],
          }),
        });
      }
    } catch (err) {
      console.error('[realtime] Failed to push room state:', err);
    } finally {
      sendingState = false;
    }
  };

  const pollOnce = async () => {
    if (closed || inFlight) return;
    inFlight = true;

    try {
      const query =
        options.role === 'host'
          ? `/api/rooms?code=${encodeURIComponent(roomCode)}&sinceActionId=${lastActionId}`
          : `/api/rooms?code=${encodeURIComponent(roomCode)}`;

      const res = await fetch(query, { cache: 'no-store' });

      if (res.status === 404) {
        if (options.role === 'player') {
          options.onStatus?.(
            'CHANNEL_ERROR',
            `La sala ${roomCode} no existe o ya se ha cerrado.`
          );
          stopPolling();
        }
        return;
      }

      if (!res.ok) return;

      const data = (await res.json()) as RoomPollResponse;
      if (closed) return;

      if (options.role === 'host' && Array.isArray(data.actions)) {
        for (const item of data.actions) {
          if (item.id > lastActionId) {
            lastActionId = item.id;
            options.onAction?.(item.action);
          }
        }
      } else if (options.role === 'player' && data.version !== lastVersion) {
        lastVersion = data.version;
        options.onState?.({
          roomState: data.roomState,
          lobbyPlayers: data.lobbyPlayers,
        });
      }
    } catch {
      // Transient network hiccup; retry on next poll tick
    } finally {
      inFlight = false;
    }
  };

  const startPolling = () => {
    if (closed || pollTimer !== null) return;
    pollTimer = window.setInterval(() => {
      void pollOnce();
    }, POLL_INTERVAL_MS);
  };

  const stopPolling = () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  if (options.role === 'host') {
    void (async () => {
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'create', code: roomCode }),
        });

        if (closed) return;

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          options.onStatus?.(
            'CHANNEL_ERROR',
            errData.error ?? 'No se pudo crear la sala en Neon PostgreSQL.'
          );
          return;
        }

        options.onStatus?.('SUBSCRIBED');
        startPolling();
      } catch {
        if (!closed) {
          options.onStatus?.(
            'CHANNEL_ERROR',
            'No se pudo conectar con /api/rooms.'
          );
        }
      }
    })();
  } else {
    void (async () => {
      try {
        const res = await fetch(`/api/rooms?code=${encodeURIComponent(roomCode)}`, {
          cache: 'no-store',
        });

        if (closed) return;

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          options.onStatus?.(
            'CHANNEL_ERROR',
            errData.error ?? `No se encontró la sala ${roomCode}.`
          );
          return;
        }

        const data = (await res.json()) as RoomPollResponse;
        lastVersion = data.version;
        options.onStatus?.('SUBSCRIBED');
        options.onState?.({
          roomState: data.roomState,
          lobbyPlayers: data.lobbyPlayers,
        });
        startPolling();
      } catch {
        if (!closed) {
          options.onStatus?.(
            'CHANNEL_ERROR',
            'Error de red al unirse a la sala.'
          );
        }
      }
    })();
  }

  return {
    roomCode,
    sendState: (payload) => {
      if (closed || options.role !== 'host') return;
      pendingState = payload;
      void flushState();
    },
    sendAction: (action) => {
      if (closed) return;
      void fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'action',
          code: roomCode,
          action,
        }),
      }).catch((err) => {
        console.error('[realtime] Failed to send action:', err);
      });
    },
    close: () => {
      if (closed) return;
      closed = true;
      stopPolling();
      if (options.role === 'host') {
        void fetch(`/api/rooms?code=${encodeURIComponent(roomCode)}`, {
          method: 'DELETE',
          keepalive: true,
        }).catch(() => {});
      }
      options.onStatus?.('CLOSED');
    },
  };
}
