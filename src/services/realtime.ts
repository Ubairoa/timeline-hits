import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { LobbyPlayer, PublicRoomState } from '../types';

let supabaseClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return Boolean(url && key);
}

function getSupabaseClient(): SupabaseClient {
  if (supabaseClient) return supabaseClient;
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !key) {
    throw new Error(
      'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env para el modo Online.'
    );
  }
  supabaseClient = createClient(url, key, {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  return supabaseClient;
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

export function connectToRoom(
  rawCode: string,
  callbacks: {
    onState?: (payload: RoomBroadcastPayload) => void;
    onAction?: (action: ControllerAction) => void;
    onStatus?: (status: 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR' | 'TIMED_OUT') => void;
  }
): RoomConnection {
  const client = getSupabaseClient();
  const roomCode = rawCode.trim().toUpperCase();
  const channel: RealtimeChannel = client.channel(`timeline-hits-room-${roomCode}`, {
    config: {
      broadcast: { self: false },
    },
  });

  if (callbacks.onState) {
    channel.on('broadcast', { event: 'room:state' }, ({ payload }) => {
      callbacks.onState?.(payload as RoomBroadcastPayload);
    });
  }

  if (callbacks.onAction) {
    channel.on('broadcast', { event: 'controller:action' }, ({ payload }) => {
      callbacks.onAction?.(payload as ControllerAction);
    });
  }

  channel.subscribe((status) => {
    if (
      status === 'SUBSCRIBED' ||
      status === 'CLOSED' ||
      status === 'CHANNEL_ERROR' ||
      status === 'TIMED_OUT'
    ) {
      callbacks.onStatus?.(status);
    }
  });

  return {
    roomCode,
    sendState: (payload) => {
      channel.send({
        type: 'broadcast',
        event: 'room:state',
        payload,
      });
    },
    sendAction: (action) => {
      channel.send({
        type: 'broadcast',
        event: 'controller:action',
        payload: action,
      });
    },
    close: () => {
      client.removeChannel(channel);
    },
  };
}
