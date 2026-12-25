import { CheckCircle2, Coins, Flame, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Player } from '../types';
import { Confetti } from '../components/Confetti';

interface VictoryScreenProps {
  winner: Player;
  players: Player[];
  onNewGame: () => void;
}

export function VictoryScreen({ winner, players, onNewGame }: VictoryScreenProps) {
  const isSolo = players.length === 1;
  const ranking = [...players].sort((a, b) => b.timeline.length - a.timeline.length);

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-md mx-auto px-4 pt-8 pb-8 relative">
      <Confetti />

      <div className="text-center space-y-3 relative z-10">
        <motion.div
          initial={{ scale: 0.5, rotate: -15 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', bounce: 0.5 }}
          className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-500 to-rose-500 shadow-[0_0_45px_rgba(251,191,36,0.45)]"
        >
          <Trophy className="w-10 h-10 text-zinc-950" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.12, type: 'spring', stiffness: 300, damping: 22 }}
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-amber-400">
            {isSolo ? '¡Reto completado!' : '¡Victoria!'}
          </p>
          <h1 className="text-4xl font-black text-zinc-50 mt-1">{winner.name}</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Completó su línea temporal con {winner.timeline.length} temazos
          </p>
        </motion.div>
      </div>

      <div className="my-6 space-y-5 flex-1 relative z-10">
        {isSolo && (
          <section>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5 px-0.5">
              Resumen de partida
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  Aciertos
                </span>
                <span className="text-xl font-black text-zinc-50 tabular-nums">
                  {winner.hits ?? Math.max(0, winner.timeline.length - 1)}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-400/40 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
                  <XCircle className="w-4 h-4" />
                  Fallos
                </span>
                <span className="text-xl font-black text-zinc-50 tabular-nums">
                  {winner.misses ?? 0}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-400/40 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Flame className="w-4 h-4" />
                  Mejor racha
                </span>
                <span className="text-xl font-black text-zinc-50 tabular-nums">
                  {winner.bestStreak ?? 0}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300">
                  <Coins className="w-4 h-4 text-amber-300" />
                  Fichas
                </span>
                <span className="text-xl font-black text-amber-300 tabular-nums">
                  {winner.tokens}
                </span>
              </div>
            </div>
          </section>
        )}

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5 px-0.5">
            {isSolo ? 'Tu línea temporal' : 'Línea temporal ganadora'}
          </h2>
          <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
            {winner.timeline.map((card, idx) => (
              <motion.div
                key={card.song.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-900/90 border border-zinc-800"
              >
                <span className="text-2xl font-black text-amber-300 tabular-nums w-16 shrink-0">
                  {card.song.year}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-zinc-100 truncate">
                    {card.song.title}
                  </p>
                  <p className="text-xs text-zinc-400 truncate">{card.song.artist}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {!isSolo && (
          <section>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2 px-0.5">
              Clasificación
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {ranking.map((player, idx) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${
                    player.id === winner.id
                      ? 'bg-amber-400/15 border-amber-400/60'
                      : 'bg-zinc-900/70 border-zinc-800'
                  }`}
                >
                  <span className="text-sm font-bold text-zinc-200 truncate">
                    {idx + 1}. {player.name}
                  </span>
                  <span className="text-sm font-black text-emerald-400 ml-2">
                    {player.timeline.length}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="relative z-10">
        <button
          type="button"
          onClick={onNewGame}
          className="w-full py-4 rounded-2xl font-black text-lg text-zinc-950 bg-gradient-to-r from-amber-400 via-rose-400 to-emerald-300 shadow-[0_0_30px_rgba(251,191,36,0.35)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
        >
          <RotateCcw className="w-5 h-5" />
          Nueva partida
        </button>
      </div>
    </div>
  );
}
