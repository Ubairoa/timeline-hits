import { Coins, Trophy, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Player } from '../types';

interface TimelinesModalProps {
  open: boolean;
  onClose: () => void;
  players: Player[];
  activePlayerId: string;
  goal: number;
}

export function TimelinesModal({
  open,
  onClose,
  players,
  activePlayerId,
  goal,
}: TimelinesModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] bg-zinc-950 border border-zinc-800 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-extrabold text-zinc-50">
                  Líneas temporales
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 space-y-4">
              {players.map((player) => {
                const isActive = player.id === activePlayerId;
                return (
                  <div
                    key={player.id}
                    className={`rounded-2xl p-3.5 border ${
                      isActive
                        ? 'bg-amber-400/10 border-amber-400/50'
                        : 'bg-zinc-900/70 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-base text-zinc-100">
                          {player.name}
                        </span>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-400 text-zinc-950">
                            Turno
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs font-bold">
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Coins className="w-3.5 h-3.5" />
                          {player.tokens}
                        </span>
                        <span className="text-emerald-400">
                          {player.timeline.length}/{goal}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                      {player.timeline.map((card) => (
                        <div
                          key={card.song.id}
                          className="shrink-0 w-24 rounded-xl bg-zinc-950/90 border border-zinc-800 p-2"
                        >
                          <div className="text-sm font-black text-amber-300">
                            {card.song.year}
                          </div>
                          <div className="text-[11px] font-semibold text-zinc-200 truncate mt-0.5">
                            {card.song.title}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
