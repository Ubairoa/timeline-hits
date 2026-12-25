import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Plus, Zap } from 'lucide-react';
import type { Player, StealAttempt, TimelineCard } from '../types';
import { groupTimelineByYear, type TimelineYearGroup } from '../utils/gameLogic';

interface TimelineTrackProps {
  timeline: TimelineCard[];
  selectedPosition: number | null;
  onSelectPosition?: (position: number) => void;
  stealAttempt: StealAttempt | null;
  players: Player[];
  label?: string;
  readOnly?: boolean;
}

function YearGroupCard({ group }: { group: TimelineYearGroup }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const count = group.cards.length;
  const safeIndex = activeIndex % count;
  const currentCard = group.cards[safeIndex];

  useEffect(() => {
    if (count <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 3000);
    return () => window.clearInterval(id);
  }, [count]);

  const handleNext = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  };

  return (
    <motion.div
      layout
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      onClick={count > 1 ? handleNext : undefined}
      role={count > 1 ? 'button' : undefined}
      tabIndex={count > 1 ? 0 : undefined}
      onKeyDown={
        count > 1
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleNext();
              }
            }
          : undefined
      }
      title={count > 1 ? 'Toca para ver la siguiente canción de este año' : undefined}
      className={`w-28 h-28 rounded-2xl bg-gradient-to-b from-zinc-800/95 to-zinc-900 border p-2.5 flex flex-col justify-between shadow-lg snap-center overflow-hidden ${
        count > 1
          ? 'border-amber-400/50 cursor-pointer hover:border-amber-400/80'
          : 'border-zinc-700/80'
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="text-2xl font-black tracking-tight text-amber-300 leading-none">
          {group.year}
        </span>
        {count > 1 && (
          <span className="px-1.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/40 text-[10px] font-black text-amber-200 leading-none">
            x{count}
          </span>
        )}
      </div>

      <div className="min-h-[38px] flex flex-col justify-end overflow-hidden">
        {count === 1 ? (
          <div>
            <p className="text-xs font-bold text-zinc-100 line-clamp-2 leading-snug">
              {currentCard.song.title}
            </p>
            <p className="text-[10px] font-medium text-zinc-400 truncate mt-0.5">
              {currentCard.song.artist}
            </p>
          </div>
        ) : (
          <>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentCard.song.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <p className="text-xs font-bold text-zinc-100 truncate leading-snug">
                  {currentCard.song.title}
                </p>
                <p className="text-[10px] font-medium text-zinc-400 truncate mt-0.5">
                  {currentCard.song.artist}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-center gap-1 mt-1.5" aria-hidden="true">
              {group.cards.map((c, idx) => (
                <span
                  key={c.song.id}
                  className={`h-1 rounded-full transition-all ${
                    idx === safeIndex ? 'w-3 bg-amber-300' : 'w-1 bg-zinc-600'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

export function TimelineTrack({
  timeline,
  selectedPosition,
  onSelectPosition,
  stealAttempt,
  players,
  label,
  readOnly = false,
}: TimelineTrackProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [maxScroll, setMaxScroll] = useState(0);

  const groups = useMemo(() => groupTimelineByYear(timeline), [timeline]);

  const stealer = stealAttempt
    ? players.find((p) => p.id === stealAttempt.playerId)
    : null;

  const measureScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = Math.max(0, Math.ceil(el.scrollWidth - el.clientWidth));
    setMaxScroll(max);
    setScrollLeft(Math.min(el.scrollLeft, max));
  }, []);

  useEffect(() => {
    measureScroll();
    const el = scrollRef.current;
    if (!el) return;

    const ro = new ResizeObserver(() => measureScroll());
    ro.observe(el);
    window.addEventListener('resize', measureScroll);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureScroll);
    };
  }, [groups.length, measureScroll]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollLeft(el.scrollLeft);
  };

  const handleSliderChange = (value: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.style.scrollBehavior = 'auto';
    el.scrollLeft = value;
    setScrollLeft(value);
  };

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 260, behavior: 'smooth' });
  };

  const getSlotPosition = (slotIdx: number): number => {
    if (slotIdx === 0) return 0;
    if (slotIdx >= groups.length) return timeline.length;
    return groups[slotIdx].startIndex;
  };

  const getSlotHint = (slotIdx: number): string => {
    if (groups.length === 0) return 'Aquí';
    if (slotIdx === 0) return `< ${groups[0].year}`;
    if (slotIdx === groups.length) return `> ${groups[groups.length - 1].year}`;
    return `${groups[slotIdx - 1].year}-${groups[slotIdx].year}`;
  };

  const hasOverflow = maxScroll > 4;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between px-1 mb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          {label ?? `Tu línea temporal (${timeline.length})`}
        </span>
        <span className="text-xs text-zinc-500">
          {readOnly
            ? hasOverflow
              ? 'Desliza para ver años'
              : 'Vista en tiempo real'
            : hasOverflow
              ? 'Desliza y toca [ + ]'
              : 'Toca [ + ] para colocar'}
        </span>
      </div>

      <div className="relative flex items-center gap-2">
        {hasOverflow && (
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            disabled={scrollLeft <= 2}
            aria-label="Desplazar línea temporal a la izquierda"
            className="hidden sm:flex shrink-0 w-10 h-28 rounded-2xl bg-zinc-900 border border-zinc-800 items-center justify-center text-zinc-300 hover:text-amber-300 hover:border-amber-400/50 disabled:opacity-30 active:scale-95 transition"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className={`flex-1 flex items-center gap-2.5 overflow-x-auto pb-3 pt-2 px-1 timeline-scrollbar snap-x sm:snap-none ${
            !hasOverflow ? 'sm:justify-center' : ''
          }`}
        >
          {Array.from({ length: groups.length + 1 }).map((_, slotIdx) => {
            const targetPos = getSlotPosition(slotIdx);
            const isSelected = selectedPosition === targetPos;
            const isStealSlot = stealAttempt?.position === targetPos;
            const group = groups[slotIdx];

            return (
              <motion.div
                key={group ? `group-${group.year}` : 'slot-end'}
                layout
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="flex items-center gap-2.5 shrink-0"
              >
                <motion.button
                  type="button"
                  disabled={readOnly || !onSelectPosition}
                  whileHover={readOnly ? undefined : { scale: 1.05 }}
                  whileTap={readOnly ? undefined : { scale: 0.92 }}
                  onClick={() => onSelectPosition?.(targetPos)}
                  className={`relative flex flex-col items-center justify-center w-16 h-28 rounded-2xl border-2 transition-colors snap-center ${
                    readOnly ? 'cursor-default' : ''
                  } ${
                    isSelected
                      ? 'bg-amber-400/20 border-amber-400 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)] scale-105'
                      : isStealSlot
                        ? 'bg-rose-500/15 border-rose-400/80 text-rose-200'
                        : 'bg-zinc-900/90 border-dashed border-zinc-700 text-zinc-400 hover:border-amber-400/60 hover:text-amber-300 disabled:hover:border-zinc-700 disabled:hover:text-zinc-400'
                  }`}
                >
                  {isStealSlot && stealer && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-rose-500 text-[10px] font-extrabold text-white whitespace-nowrap inline-flex items-center gap-0.5 shadow">
                      <Zap className="w-2.5 h-2.5 fill-white" />
                      {stealer.name.slice(0, 7)}
                    </span>
                  )}

                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      isSelected
                        ? 'bg-amber-400 text-zinc-950'
                        : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    <Plus className="w-6 h-6 stroke-[2.75]" />
                  </div>

                  <span className="mt-2 text-[10px] font-bold tracking-tight text-center leading-tight px-1">
                    {getSlotHint(slotIdx)}
                  </span>
                </motion.button>

                {group && <YearGroupCard group={group} />}
              </motion.div>
            );
          })}
        </div>

        {hasOverflow && (
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            disabled={scrollLeft >= maxScroll - 2}
            aria-label="Desplazar línea temporal a la derecha"
            className="hidden sm:flex shrink-0 w-10 h-28 rounded-2xl bg-zinc-900 border border-zinc-800 items-center justify-center text-zinc-300 hover:text-amber-300 hover:border-amber-400/50 disabled:opacity-30 active:scale-95 transition"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {hasOverflow && (
        <div className="hidden sm:flex items-center gap-3 px-12 pt-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 shrink-0 tabular-nums">
            {groups[0]?.year ?? 'Inicio'}
          </span>
          <input
            type="range"
            min={0}
            max={maxScroll}
            step={1}
            value={Math.round(scrollLeft)}
            onInput={(e) => handleSliderChange(Number(e.currentTarget.value))}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label="Desplazar línea temporal"
            style={
              {
                '--slider-percent': `${maxScroll > 0 ? (scrollLeft / maxScroll) * 100 : 0}%`,
                '--slider-fill': '#fbbf24',
              } as React.CSSProperties
            }
            className="custom-slider"
          />
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 shrink-0 tabular-nums">
            {groups[groups.length - 1]?.year ?? 'Fin'}
          </span>
        </div>
      )}
    </div>
  );
}
