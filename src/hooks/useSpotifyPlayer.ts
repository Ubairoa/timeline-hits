import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpotifyPlayerInstance } from '../types/spotify-sdk';
import {
  clearSpotifyTokens,
  getValidSpotifyAccessToken,
  SpotifyApiError,
  startSpotifyPlayback,
} from '../services/spotify';

export interface SpotifyPlayerError {
  code: 'AUTH_EXPIRED' | 'PREMIUM_REQUIRED' | 'PLAYBACK' | 'INIT';
  message: string;
}

export interface SpotifyPlayerController {
  deviceId: string | null;
  isReady: boolean;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  error: SpotifyPlayerError | null;
  playOrToggleUri: (uri: string) => Promise<boolean>;
  restartUri: (uri: string) => Promise<boolean>;
  pause: () => Promise<void>;
  resetTrack: () => void;
  clearError: () => void;
}

let sdkLoadPromise: Promise<void> | null = null;

function loadSpotifySdk(): Promise<void> {
  if (window.Spotify) return Promise.resolve();
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.scdn.co/spotify-player.js"]'
    );

    window.onSpotifyWebPlaybackSDKReady = () => resolve();

    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      script.onerror = () => {
        sdkLoadPromise = null;
        reject(new Error('No se pudo cargar el SDK de Spotify.'));
      };
      document.body.appendChild(script);
    }
  });

  return sdkLoadPromise;
}

export function useSpotifyPlayer(enabled: boolean): SpotifyPlayerController {
  const playerRef = useRef<SpotifyPlayerInstance | null>(null);
  const loadedUriRef = useRef<string | null>(null);

  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(30_000);
  const [error, setError] = useState<SpotifyPlayerError | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (playerRef.current) {
        console.log('[Spotify SDK] Disconnecting player');
        playerRef.current.disconnect();
      }
      playerRef.current = null;
      loadedUriRef.current = null;
      setDeviceId(null);
      setIsReady(false);
      setIsPlaying(false);
      setPositionMs(0);
      setError(null);
      return;
    }

    let cancelled = false;

    loadSpotifySdk()
      .then(() => {
        if (cancelled || !window.Spotify) return;

        const player = new window.Spotify.Player({
          name: 'Timeline Hits',
          volume: 0.85,
          getOAuthToken: (cb) => {
            getValidSpotifyAccessToken()
              .then((token) => cb(token))
              .catch((err) => {
                console.error('[Spotify SDK] Token refresh failed:', err);
                if (!cancelled) {
                  setError({
                    code: 'AUTH_EXPIRED',
                    message: 'Tu sesión de Spotify ha expirado. Vuelve a iniciar sesión.',
                  });
                }
              });
          },
        });

        player.addListener('ready', ({ device_id }) => {
          if (cancelled) return;
          console.log('[Spotify SDK] Ready with device_id:', device_id);
          setDeviceId(device_id);
          setIsReady(true);
          setError(null);
        });

        player.addListener('not_ready', ({ device_id }) => {
          if (cancelled) return;
          console.warn('[Spotify SDK] Device offline:', device_id);
          setIsReady(false);
        });

        player.addListener('initialization_error', ({ message }) => {
          if (cancelled) return;
          console.error('[Spotify SDK] initialization_error:', message);
          setError({
            code: 'INIT',
            message:
              'Este navegador no soporta el Spotify Web Playback SDK (DRM).',
          });
        });

        player.addListener('authentication_error', ({ message }) => {
          if (cancelled) return;
          console.error('[Spotify SDK] authentication_error:', message);
          clearSpotifyTokens();
          setError({
            code: 'AUTH_EXPIRED',
            message: 'Tu token de Spotify ha expirado o es inválido.',
          });
        });

        player.addListener('account_error', ({ message }) => {
          if (cancelled) return;
          console.error('[Spotify SDK] account_error:', message);
          setError({
            code: 'PREMIUM_REQUIRED',
            message:
              'Spotify indicó que esta cuenta no puede reproducir con el SDK (se requiere Premium).',
          });
        });

        player.addListener('playback_error', ({ message }) => {
          if (cancelled) return;
          console.error('[Spotify SDK] playback_error:', message);
          setError({
            code: 'PLAYBACK',
            message: 'Error al reproducir la pista en Spotify.',
          });
        });

        player.addListener('player_state_changed', (state) => {
          if (cancelled || !state) return;
          setIsPlaying(!state.paused);
          setPositionMs(state.position);
          if (state.duration > 0) {
            setDurationMs(state.duration);
          }
        });

        playerRef.current = player;
        player.connect();
      })
      .catch((err) => {
        console.error('[Spotify SDK] Failed to load script:', err);
        if (!cancelled) {
          setError({
            code: 'INIT',
            message: 'No se pudo cargar el SDK de Spotify.',
          });
        }
      });

    return () => {
      cancelled = true;
      playerRef.current?.disconnect();
      playerRef.current = null;
      loadedUriRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setPositionMs((prev) => Math.min(prev + 250, durationMs));
    }, 250);
    return () => window.clearInterval(id);
  }, [isPlaying, durationMs]);

  const pause = useCallback(async () => {
    try {
      await playerRef.current?.pause();
    } catch {
      // Ignore pause errors when inactive
    }
    setIsPlaying(false);
  }, []);

  const resetTrack = useCallback(() => {
    loadedUriRef.current = null;
    setIsPlaying(false);
    setPositionMs(0);
    setDurationMs(30_000);
  }, []);

  const playOrToggleUri = useCallback(
    async (uri: string): Promise<boolean> => {
      const player = playerRef.current;
      if (!player || !deviceId) {
        console.error('[Spotify SDK] Cannot play: player not ready or missing device_id');
        setError({
          code: 'PLAYBACK',
          message: 'El reproductor de Spotify no está listo.',
        });
        return false;
      }

      try {
        setError(null);
        if (player.activateElement) {
          await player.activateElement();
        }

        if (loadedUriRef.current === uri) {
          await player.togglePlay();
          return true;
        }

        await startSpotifyPlayback(deviceId, uri, 0);
        loadedUriRef.current = uri;
        setPositionMs(0);
        setIsPlaying(true);
        return true;
      } catch (err) {
        console.error('[Spotify SDK] playOrToggleUri failed:', err);
        if (err instanceof SpotifyApiError) {
          setError({
            code:
              err.code === 'AUTH_EXPIRED'
                ? 'AUTH_EXPIRED'
                : err.code === 'PREMIUM_REQUIRED'
                  ? 'PREMIUM_REQUIRED'
                  : 'PLAYBACK',
            message: err.message,
          });
        } else {
          setError({
            code: 'PLAYBACK',
            message: 'No se pudo iniciar la reproducción en Spotify.',
          });
        }
        return false;
      }
    },
    [deviceId]
  );

  const restartUri = useCallback(
    async (uri: string): Promise<boolean> => {
      const player = playerRef.current;
      if (!player || !deviceId) return false;

      try {
        setError(null);
        if (player.activateElement) {
          await player.activateElement();
        }
        if (loadedUriRef.current === uri) {
          await player.seek(0);
          await player.resume();
          setPositionMs(0);
          setIsPlaying(true);
          return true;
        }
        await startSpotifyPlayback(deviceId, uri, 0);
        loadedUriRef.current = uri;
        setPositionMs(0);
        setIsPlaying(true);
        return true;
      } catch (err) {
        console.error('[Spotify SDK] restartUri failed:', err);
        setError({
          code: 'PLAYBACK',
          message: 'No se pudo reiniciar la pista en Spotify.',
        });
        return false;
      }
    },
    [deviceId]
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    deviceId,
    isReady,
    isPlaying,
    positionMs,
    durationMs,
    error,
    playOrToggleUri,
    restartUri,
    pause,
    resetTrack,
    clearError,
  };
}
