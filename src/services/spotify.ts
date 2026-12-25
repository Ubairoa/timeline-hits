import type { Song } from '../types';

const TOKEN_STORAGE_KEY = 'timeline-hits-spotify-tokens-v1';
const VERIFIER_STORAGE_KEY = 'timeline-hits-spotify-verifier';

const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-modify-playback-state',
];

export interface SpotifyTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export interface SpotifyUserProfile {
  id: string;
  displayName: string;
  product: string;
  isPremium: boolean;
}

export interface SpotifyTrackInfo {
  uri: string;
  artworkUrl: string;
}

export class SpotifyApiError extends Error {
  code: 'AUTH_EXPIRED' | 'PREMIUM_REQUIRED' | 'NETWORK' | 'NOT_FOUND';

  constructor(
    code: 'AUTH_EXPIRED' | 'PREMIUM_REQUIRED' | 'NETWORK' | 'NOT_FOUND',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

const trackCache = new Map<string, SpotifyTrackInfo | null>();

export function getSpotifyClientId(): string {
  return (import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '').trim();
}

export function getSpotifyRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const data = new TextEncoder().encode(plain);
  return crypto.subtle.digest('SHA-256', data);
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function loadSpotifyTokens(): SpotifyTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpotifyTokens;
    if (!parsed?.accessToken || !parsed?.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSpotifyTokens(tokens: SpotifyTokens): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

export function clearSpotifyTokens(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(VERIFIER_STORAGE_KEY);
}

export async function startSpotifyLogin(): Promise<void> {
  const clientId = getSpotifyClientId();
  if (!clientId) {
    throw new Error('Falta configurar VITE_SPOTIFY_CLIENT_ID en el archivo .env.');
  }

  const verifier = generateRandomString(64);
  sessionStorage.setItem(VERIFIER_STORAGE_KEY, verifier);

  const hashed = await sha256(verifier);
  const challenge = base64UrlEncode(hashed);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getSpotifyRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES.join(' '),
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function handleSpotifyCallback(): Promise<{
  handled: boolean;
  error?: string;
}> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const authError = url.searchParams.get('error');

  if (!code && !authError) {
    return { handled: false };
  }

  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  window.history.replaceState({}, document.title, url.pathname + url.search);

  if (authError) {
    return {
      handled: true,
      error:
        authError === 'access_denied'
          ? 'Has cancelado el acceso a Spotify.'
          : `Error de autorización de Spotify (${authError}).`,
    };
  }

  const clientId = getSpotifyClientId();
  const verifier = sessionStorage.getItem(VERIFIER_STORAGE_KEY);
  if (!clientId || !verifier || !code) {
    return {
      handled: true,
      error: 'No se pudo completar el inicio de sesión PKCE. Inténtalo de nuevo.',
    };
  }

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: getSpotifyRedirectUri(),
      code_verifier: verifier,
    });

    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    sessionStorage.removeItem(VERIFIER_STORAGE_KEY);

    if (!response.ok) {
      return {
        handled: true,
        error: 'No se pudo obtener el token de Spotify. Revisa la Redirect URI en tu Dashboard.',
      };
    }

    const data = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    saveSpotifyTokens({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    });

    return { handled: true };
  } catch {
    return {
      handled: true,
      error: 'Error de red al conectar con Spotify.',
    };
  }
}

export async function refreshSpotifyToken(): Promise<SpotifyTokens | null> {
  const current = loadSpotifyTokens();
  const clientId = getSpotifyClientId();
  if (!current?.refreshToken || !clientId) {
    clearSpotifyTokens();
    return null;
  }

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: current.refreshToken,
    });

    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!response.ok) {
      clearSpotifyTokens();
      return null;
    }

    const data = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    const updated: SpotifyTokens = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? current.refreshToken,
      expiresAt: Date.now() + data.expires_in * 1000,
    };

    saveSpotifyTokens(updated);
    return updated;
  } catch {
    return null;
  }
}

export async function getValidSpotifyAccessToken(): Promise<string> {
  const tokens = loadSpotifyTokens();
  if (!tokens) {
    throw new SpotifyApiError(
      'AUTH_EXPIRED',
      'Tu sesión de Spotify ha expirado. Vuelve a iniciar sesión.'
    );
  }

  if (Date.now() < tokens.expiresAt - 60_000) {
    return tokens.accessToken;
  }

  const refreshed = await refreshSpotifyToken();
  if (!refreshed) {
    throw new SpotifyApiError(
      'AUTH_EXPIRED',
      'Tu sesión de Spotify ha expirado. Vuelve a iniciar sesión.'
    );
  }

  return refreshed.accessToken;
}

async function spotifyFetch(
  input: string,
  init: RequestInit = {},
  retry = true
): Promise<Response> {
  const token = await getValidSpotifyAccessToken();
  const response = await fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401 && retry) {
    const refreshed = await refreshSpotifyToken();
    if (!refreshed) {
      throw new SpotifyApiError(
        'AUTH_EXPIRED',
        'Tu token de Spotify ha expirado. Vuelve a conectar tu cuenta.'
      );
    }
    return spotifyFetch(input, init, false);
  }

  if (response.status === 401) {
    clearSpotifyTokens();
    throw new SpotifyApiError(
      'AUTH_EXPIRED',
      'Tu token de Spotify ha expirado. Vuelve a conectar tu cuenta.'
    );
  }

  if (response.status === 403) {
    let reason = '';
    try {
      const errData = (await response.json()) as { error?: { reason?: string; message?: string } };
      reason = errData.error?.reason ?? errData.error?.message ?? '';
    } catch {
      // Ignore parse error
    }
    if (reason.toUpperCase().includes('PREMIUM')) {
      throw new SpotifyApiError(
        'PREMIUM_REQUIRED',
        'Necesitas una cuenta de Spotify Premium para reproducir canciones con el SDK.'
      );
    }
  }

  return response;
}

export async function fetchSpotifyProfile(): Promise<SpotifyUserProfile> {
  const response = await spotifyFetch('https://api.spotify.com/v1/me');
  if (!response.ok) {
    throw new SpotifyApiError('NETWORK', 'No se pudo obtener tu perfil de Spotify.');
  }
  const data = (await response.json()) as {
    id: string;
    display_name?: string;
    email?: string;
    product?: string;
  };
  console.log('[Spotify /v1/me]', data, 'product:', data.product);
  const product = data.product ?? 'unknown';
  const normalized = product.toLowerCase();
  const isPremium = normalized !== 'free' && normalized !== 'open';
  return {
    id: data.id,
    displayName: data.display_name || data.email || 'Usuario Spotify',
    product,
    isPremium,
  };
}

interface SpotifyTrackItem {
  uri: string;
  album?: { images?: Array<{ url: string }> };
}

export async function resolveSpotifyTrack(
  song: Song,
  signal?: AbortSignal
): Promise<SpotifyTrackInfo | null> {
  if (trackCache.has(song.id)) {
    return trackCache.get(song.id) ?? null;
  }

  if (song.spotifyUri) {
    const trackId = song.spotifyUri.split(':').pop();
    let artworkUrl = '';
    if (trackId) {
      const res = await spotifyFetch(`https://api.spotify.com/v1/tracks/${trackId}`, { signal });
      if (res.ok) {
        const data = (await res.json()) as SpotifyTrackItem;
        artworkUrl = data.album?.images?.[0]?.url ?? '';
      }
    }
    const info: SpotifyTrackInfo = { uri: song.spotifyUri, artworkUrl };
    trackCache.set(song.id, info);
    return info;
  }

  const queries = [
    `track:${song.title} artist:${song.artist}`,
    song.query,
  ];

  for (const q of queries) {
    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=1`;
    const res = await spotifyFetch(url, { signal });
    if (!res.ok) {
      console.error('[Spotify Search] HTTP error:', res.status, 'query:', q);
      continue;
    }
    const data = (await res.json()) as { tracks?: { items?: SpotifyTrackItem[] } };
    const item = data.tracks?.items?.[0];
    if (item?.uri) {
      const info: SpotifyTrackInfo = {
        uri: item.uri,
        artworkUrl: item.album?.images?.[0]?.url ?? '',
      };
      trackCache.set(song.id, info);
      return info;
    }
  }

  console.warn('[Spotify Search] No track found for:', song.title, '-', song.artist);
  trackCache.set(song.id, null);
  return null;
}

export async function startSpotifyPlayback(
  deviceId: string,
  trackUri: string,
  positionMs = 0
): Promise<void> {
  const res = await spotifyFetch(
    `https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uris: [trackUri],
        position_ms: positionMs,
      }),
    }
  );

  if (!res.ok && res.status !== 204) {
    let bodyText = '';
    try {
      bodyText = await res.text();
    } catch {
      // Ignore
    }
    console.error('[Spotify Play] Failed:', res.status, bodyText);
    throw new SpotifyApiError(
      res.status === 403 ? 'PREMIUM_REQUIRED' : 'NETWORK',
      `No se pudo reproducir en Spotify (HTTP ${res.status}).`
    );
  }
}
