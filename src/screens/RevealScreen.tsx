import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Disc3,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Player, TurnOutcome } from '../types';

interface RevealScreenProps {
  outcome: TurnOutcome;
  players: Player[];
  hasWinner: boolean;
  nextButtonLabel?: string;
  onClaimBonusToken: () => void;
  onNextTurn: () => void;
}

export function RevealScreen({
  outcome,
  players,
  hasWinner,
  nextButtonLabel,
  onClaimBonusToken,
  onNextTurn,
}: RevealScreenProps) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setFlipped(true), 220);
    return () => window.clearTimeout(timer);
  }, [outcome.song.id]);

  const activePlayer = players.find((p) => p.id === outcome.activePlayerId);
  const stealer = outcome.steal
    ? players.find((p) => p.id === outcome.steal?.playerId)
    : null;

  const isSuccess = outcome.activeCorrect;
  const isStealSuccess = !outcome.activeCorrect && outcome.steal?.correct;

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-md mx-auto px-4 pt-6 pb-8">
      <div className="text-center space-y-2">
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.35 }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black border ${
            isSuccess
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
              : isStealSuccess
                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                : 'bg-rose-500/20 border-rose-400 text-rose-200'
          }`}
        >
          {isSuccess ? (
            <>
              <CheckCircle2 className="w-5 h-5" />
              ¡Posición correcta, {activePlayer?.name}!
            </>
          ) : isStealSuccess ? (
            <>
              <Zap className="w-5 h-5 fill-amber-300" />
              ¡Robo exitoso de {stealer?.name}!
            </>
          ) : (
            <>
              <XCircle className="w-5 h-5" />
              Posición incorrecta
            </>
          )}
        </motion.div>

        {!isSuccess && outcome.steal && !outcome.steal.correct && stealer && (
          <p className="text-xs font-semibold text-zinc-400">
            {stealer.name} también falló el robo (-1 ficha). Carta descartada.
          </p>
        )}
        {!isSuccess && !outcome.steal && (
          <p className="text-xs font-semibold text-zinc-400">
            La canción se descarta del turno de {activePlayer?.name}.
          </p>
        )}
        {isSuccess && stealer && (
          <p className="text-xs font-semibold text-zinc-400">
            {activePlayer?.name} mantiene la carta. {stealer.name} pierde su ficha de robo.
          </p>
        )}
      </div>

      <div className="my-5 flex-1 flex items-center justify-center perspective-1000">
        <motion.div
          initial={{ rotateY: 180 }}
          animate={{ rotateY: flipped ? 0 : 180 }}
          transition={{ duration: 0.75, type: 'spring', bounce: 0.25 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-full max-w-[330px] aspect-[3/4]"
        >
          {/* Card Back */}
          <div
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            className="absolute inset-0 rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 border-2 border-amber-400/50 flex flex-col items-center justify-center p-6 shadow-2xl"
          >
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-fuchsia-600 flex items-center justify-center shadow-[0_0_40px_rgba(251,191,36,0.4)]">
              <Disc3 className="w-12 h-12 text-zinc-950" />
            </div>
            <p className="mt-4 text-sm font-bold uppercase tracking-[0.25em] text-amber-300">
              Revelando...
            </p>
          </div>

          {/* Card Front */}
          <div
            style={{ backfaceVisibility: 'hidden' }}
            className={`absolute inset-0 rounded-3xl p-5 flex flex-col justify-between border-2 shadow-2xl overflow-hidden ${
              isSuccess
                ? 'bg-gradient-to-b from-zinc-900 via-zinc-950 to-emerald-950/50 border-emerald-400/80 shadow-[0_0_45px_rgba(52,211,153,0.22)]'
                : isStealSuccess
                  ? 'bg-gradient-to-b from-zinc-900 via-zinc-950 to-amber-950/50 border-amber-400/80 shadow-[0_0_45px_rgba(251,191,36,0.22)]'
                  : 'bg-gradient-to-b from-zinc-900 via-zinc-950 to-rose-950/50 border-rose-500/80 shadow-[0_0_45px_rgba(251,113,133,0.22)]'
            }`}
          >
            <div className="flex justify-center">
              {outcome.artworkUrl ? (
                <img
                  src={outcome.artworkUrl}
                  alt={outcome.song.title}
                  className="w-40 h-40 rounded-2xl object-cover shadow-xl border border-white/10"
                />
              ) : (
                <div className="w-40 h-40 rounded-2xl bg-gradient-to-br from-amber-500/30 via-rose-500/30 to-emerald-500/30 border border-white/10 flex items-center justify-center">
                  <Disc3 className="w-16 h-16 text-amber-300/80" />
                </div>
              )}
            </div>

            <div className="text-center space-y-1 my-2">
              <div className="text-7xl font-black tracking-tighter leading-none bg-gradient-to-b from-white via-amber-200 to-amber-400 bg-clip-text text-transparent">
                {outcome.song.year}
              </div>
              <h2 className="text-xl font-extrabold text-zinc-50 leading-tight line-clamp-2 pt-1">
                {outcome.song.title}
              </h2>
              <p className="text-sm font-semibold text-zinc-400 truncate">
                {outcome.song.artist}
              </p>
            </div>

            <div className="text-center text-xs font-bold uppercase tracking-wider text-zinc-500">
              {isSuccess
                ? `Añadida a ${activePlayer?.name}`
                : isStealSuccess
                  ? `Robada por ${stealer?.name}`
                  : 'Descartada'}
            </div>
          </div>
        </motion.div>
      </div>

      <div className="space-y-3">
        {isSuccess && (
          <button
            type="button"
            disabled={outcome.bonusTokenClaimed}
            onClick={onClaimBonusToken}
            className={`w-full py-3.5 rounded-2xl font-bold text-sm border inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${
              outcome.bonusTokenClaimed
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                : 'bg-amber-400/15 border-amber-400/70 text-amber-200 hover:bg-amber-400/25'
            }`}
          >
            <Coins className="w-4 h-4" />
            {outcome.bonusTokenClaimed
              ? '¡+1 ficha añadida por acertar artista y título!'
              : '+1 ficha (acertó artista y título)'}
          </button>
        )}

        <button
          type="button"
          onClick={onNextTurn}
          className="w-full py-4 rounded-2xl font-black text-lg text-zinc-950 bg-gradient-to-r from-amber-400 via-rose-400 to-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.3)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
        >
          {hasWinner ? (
            <>
              <Trophy className="w-5 h-5" />
              Ver ganador
            </>
          ) : (
            <>
              {nextButtonLabel ?? 'Siguiente turno'}
              <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
