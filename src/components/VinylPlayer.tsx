import { motion } from 'framer-motion';
import {
  Disc3,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import type { AudioProvider } from '../types';

export interface VinylPlayerError {
  code: 'AUTH_EXPIRED' | 'PREMIUM_REQUIRED' | 'PLAYBACK' | 'NOT_FOUND';
  message: string;
}

interface VinylPlayerProps {
  provider: AudioProvider;
  isPlaying: boolean;
  canPlay: boolean;
  loading: boolean;
  currentSeconds: number;
  durationSeconds: number;
  error: VinylPlayerError | null;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSkipSong: () => void;
  onSwitchToItunes?: () => void;
  onReconnectSpotify?: () => void;
}

function formatTime(totalSeconds: number, showMinutes: boolean): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (!showMinutes) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VinylPlayer({
  provider,
  isPlaying,
  canPlay,
  loading,
  currentSeconds,
  durationSeconds,
  error,
  onTogglePlay,
  onRestart,
  onSkipSong,
  onSwitchToItunes,
  onReconnectSpotify,
}: VinylPlayerProps) {
  const progress =
    durationSeconds > 0
      ? Math.min(100, (currentSeconds / durationSeconds) * 100)
      : 0;
  const showMinutes = durationSeconds >= 60;

  return (
    <div className="flex flex-col items-center justify-center w-full py-2">
      <div className="relative flex items-center justify-center">
        <div
          className={`absolute -inset-3 rounded-full blur-2xl transition-opacity duration-500 ${
            isPlaying
              ? provider === 'spotify'
                ? 'opacity-60 bg-gradient-to-tr from-emerald-500/40 via-amber-400/35 to-rose-500/30'
                : 'opacity-60 bg-gradient-to-tr from-amber-500/40 via-rose-500/35 to-emerald-400/30'
              : 'opacity-20 bg-amber-500/20'
          }`}
        />

        <button
          type="button"
          onClick={onTogglePlay}
          disabled={loading || !canPlay}
          aria-label={isPlaying ? 'Pausar canción' : 'Reproducir canción'}
          className="relative w-52 h-52 sm:w-56 sm:h-56 rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/70 active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          <div
            className="w-full h-full rounded-full vinyl-disc shadow-[0_0_40px_rgba(0,0,0,0.9)] border border-zinc-700/70 flex items-center justify-center"
            style={{
              animationPlayState: isPlaying ? 'running' : 'paused',
            }}
          >
            <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-full border border-zinc-800/80 flex items-center justify-center">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border border-zinc-800/70 flex items-center justify-center">
                <div
                  className={`w-20 h-20 rounded-full p-[2px] shadow-inner ${
                    provider === 'spotify'
                      ? 'bg-gradient-to-br from-emerald-400 via-amber-400 to-rose-500'
                      : 'bg-gradient-to-br from-amber-400 via-rose-500 to-fuchsia-600'
                  }`}
                >
                  <div className="w-full h-full rounded-full bg-zinc-950/90 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300/80">
                      HIT
                    </span>
                    <Disc3 className="w-5 h-5 text-rose-400 mt-0.5 opacity-70" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-zinc-950/85 border-2 border-amber-400/80 backdrop-blur-sm flex items-center justify-center shadow-[0_0_25px_rgba(251,191,36,0.35)]">
              {loading ? (
                <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-7 h-7 text-amber-300 fill-amber-300" />
              ) : (
                <Play className="w-7 h-7 text-amber-300 fill-amber-300 ml-1" />
              )}
            </div>
          </div>
        </button>
      </div>

      <div className="w-full max-w-xs mt-5 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-zinc-400 px-0.5">
          <span className="inline-flex items-center gap-2 text-zinc-300">
            {isPlaying ? (
              <span className="inline-flex items-end gap-[2px] h-3.5 w-4" aria-hidden="true">
                {[0, 1, 2, 3].map((bar) => (
                  <motion.span
                    key={bar}
                    className={`w-[3px] rounded-full ${
                      provider === 'spotify' ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    animate={{
                      height: ['30%', '100%', '45%', '85%', '30%'],
                    }}
                    transition={{
                      duration: 0.75 + bar * 0.12,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: bar * 0.1,
                    }}
                  />
                ))}
              </span>
            ) : (
              <Volume2
                className={`w-3.5 h-3.5 ${
                  provider === 'spotify' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
            )}
            {loading
              ? provider === 'spotify'
                ? 'Conectando pista en Spotify...'
                : 'Buscando pista...'
              : isPlaying
                ? 'Escuchando pista misteriosa'
                : 'Pulsa el vinilo para escuchar'}
          </span>
          <span className="tabular-nums text-zinc-400">
            {formatTime(currentSeconds, showMinutes)} /{' '}
            {formatTime(durationSeconds, showMinutes)}
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-zinc-800/90 overflow-hidden border border-zinc-700/50">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-emerald-400 transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {canPlay && !loading && (
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white active:scale-95 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar
            </button>
          )}

          {error && (
            <button
              type="button"
              onClick={onSkipSong}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-500/20 border border-rose-500/50 text-rose-200 hover:bg-rose-500/30 active:scale-95 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cambiar canción
            </button>
          )}

          {error?.code === 'AUTH_EXPIRED' && onReconnectSpotify && (
            <button
              type="button"
              onClick={onReconnectSpotify}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#1DB954] text-zinc-950 active:scale-95 transition"
            >
              Reconectar Spotify
            </button>
          )}

          {provider === 'spotify' &&
            (error?.code === 'PREMIUM_REQUIRED' ||
              error?.code === 'AUTH_EXPIRED' ||
              error?.code === 'PLAYBACK') &&
            onSwitchToItunes && (
              <button
                type="button"
                onClick={onSwitchToItunes}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-400/20 border border-amber-400/50 text-amber-200 active:scale-95 transition"
              >
                Usar Solo iTunes
              </button>
            )}
        </div>

        {error && (
          <p className="text-center text-xs text-rose-300/90 leading-snug px-2">
            {error.message}
          </p>
        )}
      </div>
    </div>
  );
}
