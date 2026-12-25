import { useEffect, useMemo, useState } from 'react';
import { Coins, X, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Player, StealAttempt, TimelineCard } from '../types';
import { groupTimelineByYear } from '../utils/gameLogic';

interface StealModalProps {
  open: boolean;
  onClose: () => void;
  eligiblePlayers: Player[];
  activePlayerName: string;
  timeline: TimelineCard[];
  activePosition: number | null;
  currentSteal: StealAttempt | null;
  onConfirmSteal: (steal: StealAttempt | null) => void;
}

export function StealModal({
  open,
  onClose,
  eligiblePlayers,
  activePlayerName,
  timeline,
  activePosition,
  currentSteal,
  onConfirmSteal,
}: StealModalProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [selectedPos, setSelectedPos] = useState<number | null>(null);
  const groups = useMemo(() => groupTimelineByYear(timeline), [timeline]);

  useEffect(() => {
    if (open) {
      setSelectedPlayerId(currentSteal?.playerId ?? eligiblePlayers[0]?.id ?? '');
      setSelectedPos(currentSteal?.position ?? null);
    }
  }, [open, currentSteal, eligiblePlayers]);

  const slots = useMemo(
    () =>
      Array.from({ length: groups.length + 1 }, (_, slotIdx) => {
        const position =
          slotIdx === 0
            ? 0
            : slotIdx >= groups.length
              ? timeline.length
              : groups[slotIdx].startIndex;

        const label =
          groups.length === 0
            ? 'Único hueco'
            : slotIdx === 0
              ? `Antes de ${groups[0].year}`
              : slotIdx === groups.length
                ? `Después de ${groups[groups.length - 1].year}`
                : `Entre ${groups[slotIdx - 1].year} y ${groups[slotIdx].year}`;

        return { position, label };
      }),
    [groups, timeline.length]
  );

  const handleSave = () => {
    if (!selectedPlayerId || selectedPos === null) return;
    onConfirmSteal({ playerId: selectedPlayerId, position: selectedPos });
    onClose();
  };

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
            className="w-full max-w-md max-h-[88vh] bg-zinc-950 border border-zinc-800 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-rose-400 fill-rose-400" />
                <h2 className="text-lg font-extrabold text-zinc-50">Robo con ficha</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <p className="text-sm text-zinc-400 leading-relaxed">
                Si <span className="text-zinc-100 font-bold">{activePlayerName}</span> falla, quien robe se lleva la carta si acierta su posición alternativa (cuesta <span className="text-amber-300 font-bold">1 ficha</span>).
              </p>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  1. ¿Quién roba?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {eligiblePlayers.map((player) => {
                    const active = selectedPlayerId === player.id;
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => setSelectedPlayerId(player.id)}
                        className={`flex items-center justify-between px-3.5 py-3 rounded-xl border text-left transition ${
                          active
                            ? 'bg-rose-500/20 border-rose-400 text-white'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                        }`}
                      >
                        <span className="font-bold truncate pr-2">{player.name}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 shrink-0">
                          <Coins className="w-3.5 h-3.5" />
                          {player.tokens}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  2. Posición alternativa
                </label>
                <div className="space-y-2">
                  {slots.map(({ position, label }) => {
                    const isSameAsActive = activePosition === position;
                    const isPicked = selectedPos === position;
                    return (
                      <button
                        key={position}
                        type="button"
                        disabled={isSameAsActive}
                        onClick={() => setSelectedPos(position)}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-bold transition ${
                          isSameAsActive
                            ? 'bg-zinc-900/40 border-zinc-800/60 text-zinc-600 cursor-not-allowed'
                            : isPicked
                              ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-600'
                        }`}
                      >
                        <span>{label}</span>
                        {isSameAsActive && (
                          <span className="text-[11px] font-semibold text-zinc-500">
                            Elegida por {activePlayerName}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 flex gap-2.5">
              {currentSteal && (
                <button
                  type="button"
                  onClick={() => {
                    onConfirmSteal(null);
                    onClose();
                  }}
                  className="px-4 py-3.5 rounded-2xl font-bold text-sm bg-zinc-900 border border-zinc-700 text-zinc-300"
                >
                  Quitar robo
                </button>
              )}
              <button
                type="button"
                disabled={!selectedPlayerId || selectedPos === null}
                onClick={handleSave}
                className="flex-1 py-3.5 rounded-2xl font-extrabold text-base bg-gradient-to-r from-rose-500 to-amber-500 text-zinc-950 disabled:opacity-40 active:scale-[0.98] transition"
              >
                Confirmar robo (-1 ficha)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
