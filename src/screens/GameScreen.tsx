import { useEffect, useRef, useState } from 'react';
import { Check, Coins, Layers, RotateCcw, Sparkles, Wifi, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameState, StealAttempt, TrackMedia } from '../types';
import { fetchTrackMedia } from '../services/itunes';
import {
  resolveSpotifyTrack,
  type SpotifyTrackInfo,
} from '../services/spotify';
import type { SpotifyPlayerController } from '../hooks/useSpotifyPlayer';
import { VinylPlayer, type VinylPlayerError } from '../components/VinylPlayer';
import { TimelineTrack } from '../components/TimelineTrack';
import { TimelinesModal } from '../components/TimelinesModal';
import { StealModal } from '../components/StealModal';

interface GameScreenProps {
  state: GameState;
  spotifyPlayer: SpotifyPlayerController;
  hostRoomCode: string | null;
  onSelectPosition: (position: number) => void;
  onSetSteal: (steal: StealAttempt | null) => void;
  onConfirmTurn: (artworkUrl?: string) => void;
  onArtworkReady?: (artworkUrl?: string) => void;
  onSkipSong: () => void;
  onSwitchToItunes: () => void;
  onReconnectSpotify: () => void;
  onResetGame: () => void;
}

export function GameScreen({
  state,
  spotifyPlayer,
  hostRoomCode,
  onSelectPosition,
  onSetSteal,
  onConfirmTurn,
  onArtworkReady,
  onSkipSong,
  onSwitchToItunes,
  onReconnectSpotify,
  onResetGame,
}: GameScreenProps) {
  const [turnFallbackToItunes, setTurnFallbackToItunes] = useState(false);

  const usingSpotify =
    state.audioProvider === 'spotify' && !turnFallbackToItunes;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [itunesMedia, setItunesMedia] = useState<TrackMedia | null>(null);
  const [itunesPlaying, setItunesPlaying] = useState(false);
  const [itunesCurrentTime, setItunesCurrentTime] = useState(0);
  const [itunesDuration, setItunesDuration] = useState(30);

  const [spotifyTrack, setSpotifyTrack] = useState<SpotifyTrackInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<VinylPlayerError | null>(null);
  const [showTimelines, setShowTimelines] = useState(false);
  const [showSteal, setShowSteal] = useState(false);
  const [autoSkipCount, setAutoSkipCount] = useState(0);
  const [showStarterBanner, setShowStarterBanner] = useState(
    Boolean(state.starterPlayerName)
  );

  const activePlayer = state.players[state.currentPlayerIndex];
  const currentSong = state.currentSong;

  useEffect(() => {
    if (!state.starterPlayerName) {
      setShowStarterBanner(false);
      return;
    }
    setShowStarterBanner(true);
    const timer = window.setTimeout(() => setShowStarterBanner(false), 4500);
    return () => window.clearTimeout(timer);
  }, [state.starterPlayerName]);

  // Reset per-turn fallback whenever song or provider changes
  useEffect(() => {
    setTurnFallbackToItunes(false);
    setAutoSkipCount(0);
    spotifyPlayer.clearError();
  }, [currentSong?.id, state.audioProvider]);

  // Auto-fallback to iTunes for this turn if Spotify SDK reports a runtime error
  useEffect(() => {
    if (usingSpotify && spotifyPlayer.error) {
      console.error(
        '[Spotify -> iTunes Fallback] SDK error on current turn:',
        spotifyPlayer.error
      );
      setTurnFallbackToItunes(true);
    }
  }, [usingSpotify, spotifyPlayer.error]);

  // Resolve track for current turn (Spotify first, automatic iTunes fallback on failure)
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setItunesPlaying(false);
    setItunesCurrentTime(0);
    setItunesDuration(30);

    if (state.audioProvider === 'spotify') {
      spotifyPlayer.pause();
      spotifyPlayer.resetTrack();
    }

    if (!currentSong) {
      setItunesMedia(null);
      setSpotifyTrack(null);
      setLoading(false);
      onArtworkReady?.(undefined);
      setFetchError({
        code: 'NOT_FOUND',
        message: 'No quedan más canciones disponibles en el mazo.',
      });
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setLoading(true);
    setFetchError(null);
    setItunesMedia(null);
    setSpotifyTrack(null);

    if (usingSpotify) {
      resolveSpotifyTrack(currentSong, controller.signal)
        .then((result) => {
          if (cancelled) return;
          if (result) {
            console.log('[Spotify] Resolved track for turn:', result.uri);
            setSpotifyTrack(result);
            onArtworkReady?.(result.artworkUrl);
            setLoading(false);
          } else {
            console.error(
              '[Spotify -> iTunes Fallback] Track not found on Spotify:',
              currentSong.title,
              '-',
              currentSong.artist
            );
            setTurnFallbackToItunes(true);
          }
        })
        .catch((err: unknown) => {
          if (cancelled || (err as Error)?.name === 'AbortError') return;
          console.error('[Spotify -> iTunes Fallback] Search error:', err);
          setTurnFallbackToItunes(true);
        });
    } else {
      fetchTrackMedia(currentSong, controller.signal)
        .then((result) => {
          if (cancelled) return;
          if (result) {
            setItunesMedia(result);
            onArtworkReady?.(result.artworkUrl);
            setLoading(false);
          } else if (autoSkipCount < 3) {
            setAutoSkipCount((c) => c + 1);
            onSkipSong();
          } else {
            setLoading(false);
            setFetchError({
              code: 'NOT_FOUND',
              message: 'Esta canción no tiene vista previa disponible.',
            });
          }
        })
        .catch((err: Error) => {
          if (cancelled || err.name === 'AbortError') return;
          setLoading(false);
          setFetchError({
            code: 'PLAYBACK',
            message: 'Error de conexión con iTunes. Comprueba internet o cambia de canción.',
          });
        });
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [currentSong?.id, usingSpotify]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      spotifyPlayer.pause();
    };
  }, []);

  const handleTogglePlay = async () => {
    if (usingSpotify) {
      if (!spotifyTrack) return;
      const ok = await spotifyPlayer.playOrToggleUri(spotifyTrack.uri);
      if (!ok) {
        console.error(
          '[Spotify -> iTunes Fallback] Playback failed on PUT /play, falling back to iTunes for this turn'
        );
        setTurnFallbackToItunes(true);
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio || !itunesMedia?.previewUrl) return;

    if (itunesPlaying) {
      audio.pause();
      setItunesPlaying(false);
      return;
    }

    try {
      setFetchError(null);
      await audio.play();
      setItunesPlaying(true);
    } catch {
      setItunesPlaying(false);
      setFetchError({
        code: 'PLAYBACK',
        message: 'No se pudo reproducir el audio. Prueba a cambiar de canción.',
      });
    }
  };

  const handleRestart = async () => {
    if (usingSpotify) {
      if (!spotifyTrack) return;
      const ok = await spotifyPlayer.restartUri(spotifyTrack.uri);
      if (!ok) {
        console.error('[Spotify -> iTunes Fallback] Restart failed, falling back to iTunes');
        setTurnFallbackToItunes(true);
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio || !itunesMedia?.previewUrl) return;
    audio.currentTime = 0;
    setItunesCurrentTime(0);
    try {
      await audio.play();
      setItunesPlaying(true);
    } catch {
      setFetchError({
        code: 'PLAYBACK',
        message: 'No se pudo reiniciar el audio.',
      });
    }
  };

  const handleConfirm = () => {
    audioRef.current?.pause();
    spotifyPlayer.pause();
    const artwork = usingSpotify
      ? spotifyTrack?.artworkUrl
      : itunesMedia?.artworkUrl;
    onConfirmTurn(artwork);
  };

  const playerLoading =
    loading || (usingSpotify && !spotifyPlayer.isReady && !fetchError);
  const canPlay = usingSpotify
    ? Boolean(spotifyTrack && spotifyPlayer.isReady)
    : Boolean(itunesMedia?.previewUrl);

  const isSolo = state.players.length === 1;

  const eligibleStealers = isSolo
    ? []
    : state.players.filter((p) => {
        if (p.id === activePlayer.id || p.tokens < 1) return false;
        if (state.suddenDeathPlayerIds) {
          return state.suddenDeathPlayerIds.includes(p.id);
        }
        return true;
      });

  const suddenDeathNames =
    !isSolo && state.suddenDeathPlayerIds
      ? state.players
          .filter((p) => state.suddenDeathPlayerIds?.includes(p.id))
          .map((p) => p.name)
          .join(' vs ')
      : null;

  const stealerName = state.stealAttempt
    ? state.players.find((p) => p.id === state.stealAttempt?.playerId)?.name
    : null;

  const handleResetConfirm = () => {
    if (window.confirm('¿Salir de la partida actual y volver al inicio?')) {
      audioRef.current?.pause();
      spotifyPlayer.pause();
      onResetGame();
    }
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-md sm:max-w-3xl lg:max-w-5xl mx-auto px-4 pt-4 pb-6">
      {!usingSpotify && itunesMedia?.previewUrl && (
        <audio
          ref={audioRef}
          src={itunesMedia.previewUrl}
          preload="auto"
          onTimeUpdate={(e) => setItunesCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setItunesDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => {
            setItunesPlaying(false);
            setItunesCurrentTime(itunesDuration);
          }}
          onError={() => {
            setItunesPlaying(false);
            setFetchError({
              code: 'PLAYBACK',
              message: 'No se pudo reproducir el audio. Prueba a cambiar de canción.',
            });
          }}
        />
      )}

      <header className="max-w-md mx-auto w-full space-y-3">
        {suddenDeathNames ? (
          <div className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-rose-500/20 border border-rose-400 text-rose-100 text-xs font-black text-center">
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
            <span>MUERTE SÚBITA · {suddenDeathNames}</span>
          </div>
        ) : !isSolo && state.finalRoundActive ? (
          <div className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-100 text-xs font-black text-center">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Ronda final · ¡Última oportunidad para empatar!</span>
          </div>
        ) : null}

        <AnimatePresence>
          {showStarterBanner && state.starterPlayerName && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/50 text-amber-200 text-xs font-extrabold"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              ¡Empieza {state.starterPlayerName} por sorteo!
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                Turno de
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                  usingSpotify
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : turnFallbackToItunes
                      ? 'bg-amber-400/20 text-amber-200'
                      : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {usingSpotify
                  ? 'Spotify'
                  : turnFallbackToItunes
                    ? 'iTunes (fallback)'
                    : 'iTunes'}
              </span>
              {hostRoomCode && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold">
                  <Wifi className="w-3 h-3" />
                  {hostRoomCode}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-black text-zinc-50 truncate leading-tight">
              {activePlayer.name}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTimelines(true)}
              className="h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition"
            >
              <Layers className="w-4 h-4 text-emerald-400" />
              Todos
            </button>
            <button
              type="button"
              onClick={handleResetConfirm}
              aria-label="Nueva partida"
              className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center active:scale-95 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
            <span className="text-xs font-bold text-zinc-400">Fichas</span>
            <span className="inline-flex items-center gap-1.5 text-base font-black text-amber-300">
              <Coins className="w-4 h-4" />
              {activePlayer.tokens}
            </span>
          </div>

          <div className="flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
            <span className="text-xs font-bold text-zinc-400">Cartas</span>
            <span className="text-base font-black text-emerald-400 tabular-nums">
              {activePlayer.timeline.length} / {state.goal}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center my-3 max-w-md mx-auto w-full">
        <VinylPlayer
          provider={usingSpotify ? 'spotify' : 'itunes'}
          isPlaying={usingSpotify ? spotifyPlayer.isPlaying : itunesPlaying}
          canPlay={canPlay}
          loading={playerLoading}
          currentSeconds={usingSpotify ? spotifyPlayer.positionMs / 1000 : itunesCurrentTime}
          durationSeconds={usingSpotify ? spotifyPlayer.durationMs / 1000 : itunesDuration}
          error={fetchError}
          onTogglePlay={handleTogglePlay}
          onRestart={handleRestart}
          onSkipSong={() => {
            setAutoSkipCount(0);
            spotifyPlayer.clearError();
            onSkipSong();
          }}
          onSwitchToItunes={onSwitchToItunes}
          onReconnectSpotify={onReconnectSpotify}
        />
      </main>

      <footer className="space-y-3 w-full">
        <TimelineTrack
          timeline={activePlayer.timeline}
          selectedPosition={state.selectedPosition}
          onSelectPosition={onSelectPosition}
          stealAttempt={state.stealAttempt}
          players={state.players}
          label={
            hostRoomCode
              ? `Línea de ${activePlayer.name} (${activePlayer.timeline.length})`
              : undefined
          }
        />

        <div className="max-w-md mx-auto w-full space-y-2 pt-1">
          {state.selectedPosition !== null ? (
            <button
              type="button"
              onClick={handleConfirm}
              className="w-full py-4 rounded-2xl font-black text-lg text-zinc-950 bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-300 shadow-[0_0_28px_rgba(251,191,36,0.35)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              Confirmar posición
            </button>
          ) : (
            <div className="w-full py-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 text-center text-sm font-semibold text-zinc-400">
              {hostRoomCode
                ? `Esperando a ${activePlayer.name} o toca un [ + ] aquí`
                : 'Toca un botón [ + ] para colocar la canción'}
            </div>
          )}

          {!isSolo && (
            <button
              type="button"
              disabled={eligibleStealers.length === 0}
              onClick={() => setShowSteal(true)}
              className={`w-full py-3 rounded-2xl font-bold text-sm border inline-flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-40 ${
                state.stealAttempt
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-rose-500/50'
              }`}
            >
              <Zap className="w-4 h-4 text-rose-400" />
              {stealerName
                ? `Robo activo: ${stealerName} (editar)`
                : eligibleStealers.length > 0
                  ? 'Robo con ficha'
                  : 'Nadie más tiene fichas para robar'}
            </button>
          )}
        </div>
      </footer>

      <TimelinesModal
        open={showTimelines}
        onClose={() => setShowTimelines(false)}
        players={state.players}
        activePlayerId={activePlayer.id}
        goal={state.goal}
      />

      <StealModal
        open={showSteal}
        onClose={() => setShowSteal(false)}
        eligiblePlayers={eligibleStealers}
        activePlayerName={activePlayer.name}
        timeline={activePlayer.timeline}
        activePosition={state.selectedPosition}
        currentSteal={state.stealAttempt}
        onConfirmSteal={onSetSteal}
      />
    </div>
  );
}
