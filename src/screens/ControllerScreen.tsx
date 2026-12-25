import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Disc3,
  Gamepad2,
  Layers,
  LogOut,
  Wifi,
  XCircle,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { LobbyPlayer, PublicRoomState, StealAttempt } from '../types';
import { TimelineTrack } from '../components/TimelineTrack';
import { TimelinesModal } from '../components/TimelinesModal';
import { StealModal } from '../components/StealModal';
import { VictoryScreen } from './VictoryScreen';

interface ControllerScreenProps {
  roomCode: string;
  playerId: string;
  playerName: string;
  connectionStatus: string | null;
  lobbyPlayers: LobbyPlayer[];
  roomState: PublicRoomState | null;
  onSelectPosition: (position: number) => void;
  onConfirmTurn: () => void;
  onSetSteal: (steal: StealAttempt | null) => void;
  onLeaveRoom: () => void;
}

export function ControllerScreen({
  roomCode,
  playerId,
  playerName,
  connectionStatus,
  lobbyPlayers,
  roomState,
  onSelectPosition,
  onConfirmTurn,
  onSetSteal,
  onLeaveRoom,
}: ControllerScreenProps) {
  const [showTimelines, setShowTimelines] = useState(false);
  const [showSteal, setShowSteal] = useState(false);

  // Lobby waiting view
  if (!roomState || roomState.phase === 'setup') {
    return (
      <div className="min-h-dvh flex flex-col justify-between max-w-md mx-auto px-4 py-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-400/20 border border-emerald-400/50 text-emerald-300">
            <Gamepad2 className="w-7 h-7" />
          </div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-400">
            Sala {roomCode}
          </p>
          <h1 className="text-2xl font-black text-zinc-50">¡Hola, {playerName}!</h1>
          <p className="text-sm text-zinc-400">
            Esperando a que el Host inicie la partida...
          </p>
        </div>

        <div className="my-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
            <span>Jugadores en la sala ({lobbyPlayers.length})</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Wifi className="w-3.5 h-3.5" />
              {connectionStatus ?? 'Conectado'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {lobbyPlayers.map((p) => (
              <span
                key={p.id}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                  p.id === playerId
                    ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                }`}
              >
                {p.name} {p.id === playerId ? '(Tú)' : ''}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="w-full py-3.5 rounded-2xl font-bold text-sm bg-zinc-900 border border-zinc-800 text-zinc-300 inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
        >
          <LogOut className="w-4 h-4" />
          Salir de la sala
        </button>
      </div>
    );
  }

  // Victory view
  if (roomState.phase === 'victory') {
    const winner =
      roomState.players.find((p) => p.id === roomState.winnerId) ??
      roomState.players[0];
    return (
      <VictoryScreen
        winner={winner}
        players={roomState.players}
        onNewGame={onLeaveRoom}
      />
    );
  }

  const me = roomState.players.find((p) => p.id === playerId);
  const activePlayer = roomState.players[roomState.currentPlayerIndex];
  const isMyTurn = activePlayer?.id === playerId;

  // Reveal view
  if (roomState.phase === 'reveal' && roomState.lastOutcome) {
    const outcome = roomState.lastOutcome;
    const outcomeActive = roomState.players.find(
      (p) => p.id === outcome.activePlayerId
    );
    const stealer = outcome.steal
      ? roomState.players.find((p) => p.id === outcome.steal?.playerId)
      : null;
    const isStealSuccess = !outcome.activeCorrect && outcome.steal?.correct;

    return (
      <div className="min-h-dvh flex flex-col justify-between max-w-md mx-auto px-4 pt-6 pb-8">
        <div className="text-center space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">
            Sala {roomCode} · Revelación
          </span>
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black border ${
              outcome.activeCorrect
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : isStealSuccess
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-rose-500/20 border-rose-400 text-rose-200'
            }`}
          >
            {outcome.activeCorrect ? (
              <>
                <CheckCircle2 className="w-5 h-5" />
                ¡Acertó {outcomeActive?.name}!
              </>
            ) : isStealSuccess ? (
              <>
                <Zap className="w-5 h-5 fill-amber-300" />
                ¡Robo de {stealer?.name}!
              </>
            ) : (
              <>
                <XCircle className="w-5 h-5" />
                Posición incorrecta
              </>
            )}
          </div>
        </div>

        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="my-5 rounded-3xl p-6 bg-zinc-900 border-2 border-amber-400/50 text-center space-y-3 shadow-2xl"
        >
          {outcome.artworkUrl ? (
            <img
              src={outcome.artworkUrl}
              alt={outcome.song.title}
              className="w-36 h-36 mx-auto rounded-2xl object-cover border border-white/10"
            />
          ) : (
            <div className="w-36 h-36 mx-auto rounded-2xl bg-zinc-950 flex items-center justify-center">
              <Disc3 className="w-14 h-14 text-amber-300" />
            </div>
          )}
          <div className="text-6xl font-black text-amber-300 leading-none">
            {outcome.song.year}
          </div>
          <h2 className="text-xl font-extrabold text-zinc-50 leading-tight">
            {outcome.song.title}
          </h2>
          <p className="text-sm font-semibold text-zinc-400">
            {outcome.song.artist}
          </p>
        </motion.div>

        <div className="text-center text-xs font-semibold text-zinc-400 py-3 rounded-2xl bg-zinc-900/70 border border-zinc-800">
          Esperando a que el Host pase al siguiente turno...
        </div>
      </div>
    );
  }

  // Playing view
  const myStealActive = roomState.stealAttempt?.playerId === playerId;
  const canStealInCurrentMode =
    !roomState.suddenDeathPlayerIds ||
    roomState.suddenDeathPlayerIds.includes(playerId);
  const suddenDeathNames = roomState.suddenDeathPlayerIds
    ? roomState.players
        .filter((p) => roomState.suddenDeathPlayerIds?.includes(p.id))
        .map((p) => p.name)
        .join(' vs ')
    : null;

  return (
    <div className="min-h-dvh flex flex-col justify-between max-w-md sm:max-w-3xl mx-auto px-4 pt-4 pb-6">
      <header className="max-w-md mx-auto w-full space-y-3">
        {suddenDeathNames ? (
          <div className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-rose-500/20 border border-rose-400 text-rose-100 text-xs font-black text-center">
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
            <span>MUERTE SÚBITA · {suddenDeathNames}</span>
          </div>
        ) : roomState.finalRoundActive ? (
          <div className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-100 text-xs font-black text-center">
            <span>Ronda final · ¡Última oportunidad para empatar!</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                Sala {roomCode}
              </span>
              <span className="text-xs font-bold text-zinc-400 truncate">
                {me?.name ?? playerName}
              </span>
            </div>
            <h1 className="text-xl font-black text-zinc-50 mt-0.5">
              {isMyTurn
                ? '¡Es tu turno!'
                : `Turno de ${activePlayer?.name ?? '...'}`}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTimelines(true)}
              className="h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Layers className="w-4 h-4 text-emerald-400" />
              Todos
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="Salir de la sala"
              className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {me && (
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
              <span className="text-xs font-bold text-zinc-400">Tus fichas</span>
              <span className="inline-flex items-center gap-1.5 text-base font-black text-amber-300">
                <Coins className="w-4 h-4" />
                {me.tokens}
              </span>
            </div>
            <div className="flex-1 flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
              <span className="text-xs font-bold text-zinc-400">Tus cartas</span>
              <span className="text-base font-black text-emerald-400 tabular-nums">
                {me.timeline.length} / {roomState.goal}
              </span>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 flex flex-col justify-center space-y-5 my-4">
        <div className="max-w-md mx-auto w-full rounded-2xl bg-zinc-900/70 border border-zinc-800 p-4 text-center space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Audio en el dispositivo Host
          </p>
          <p className="text-sm text-zinc-300">
            {isMyTurn
              ? 'Escucha la canción y elige en qué hueco de tu línea temporal va.'
              : `Escucha la canción. Si crees que ${activePlayer?.name} se equivoca, ¡pulsa "¡Lo robo!"!`}
          </p>
        </div>

        {isMyTurn && me ? (
          <TimelineTrack
            timeline={me.timeline}
            selectedPosition={roomState.selectedPosition}
            onSelectPosition={onSelectPosition}
            stealAttempt={roomState.stealAttempt}
            players={roomState.players}
            label={`Tu línea temporal (${me.timeline.length})`}
          />
        ) : (
          <div className="space-y-4">
            {activePlayer && (
              <TimelineTrack
                timeline={activePlayer.timeline}
                selectedPosition={roomState.selectedPosition}
                stealAttempt={roomState.stealAttempt}
                players={roomState.players}
                label={`Línea de ${activePlayer.name} (${activePlayer.timeline.length})`}
                readOnly
              />
            )}
            {me && (
              <TimelineTrack
                timeline={me.timeline}
                selectedPosition={null}
                stealAttempt={null}
                players={roomState.players}
                label={`Tu línea temporal (${me.timeline.length})`}
                readOnly
              />
            )}
          </div>
        )}
      </main>

      <footer className="max-w-md mx-auto w-full space-y-2">
        {isMyTurn ? (
          roomState.selectedPosition !== null ? (
            <button
              type="button"
              onClick={onConfirmTurn}
              className="w-full py-4 rounded-2xl font-black text-lg text-zinc-950 bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-300 shadow-[0_0_28px_rgba(251,191,36,0.35)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              Confirmar posición
            </button>
          ) : (
            <div className="w-full py-3.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 text-center text-sm font-semibold text-zinc-400">
              Toca un botón [ + ] para colocar la canción
            </div>
          )
        ) : (
          <button
            type="button"
            disabled={!me || me.tokens < 1 || !canStealInCurrentMode}
            onClick={() => setShowSteal(true)}
            className={`w-full py-4 rounded-2xl font-black text-base border inline-flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-40 ${
              myStealActive
                ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                : 'bg-gradient-to-r from-rose-500 to-amber-500 border-transparent text-zinc-950 shadow-[0_0_24px_rgba(244,63,94,0.3)]'
            }`}
          >
            <Zap className="w-5 h-5" />
            {!canStealInCurrentMode
              ? 'Solo participan los empatados en Muerte súbita'
              : myStealActive
                ? '¡Robo activado! (toca para cambiar)'
                : me && me.tokens >= 1
                  ? '¡Lo robo! (-1 ficha)'
                  : 'Sin fichas para robar'}
          </button>
        )}
      </footer>

      <TimelinesModal
        open={showTimelines}
        onClose={() => setShowTimelines(false)}
        players={roomState.players}
        activePlayerId={activePlayer?.id ?? ''}
        goal={roomState.goal}
      />

      {me && activePlayer && !isMyTurn && (
        <StealModal
          open={showSteal}
          onClose={() => setShowSteal(false)}
          eligiblePlayers={[me]}
          activePlayerName={activePlayer.name}
          timeline={activePlayer.timeline}
          activePosition={roomState.selectedPosition}
          currentSteal={myStealActive ? roomState.stealAttempt : null}
          onConfirmSteal={onSetSteal}
        />
      )}
    </div>
  );
}
