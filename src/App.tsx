import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type {
  AudioProvider,
  GameState,
  GenrePackId,
  LobbyPlayer,
  PlayMode,
  PopularityFilter,
  PublicRoomState,
  StealAttempt,
  YearRange,
} from './types';
import {
  clearGameState,
  createInitialGameState,
  drawNextSong,
  evaluateRoundResult,
  insertCardSorted,
  isEndOfCurrentRound,
  isPlacementCorrect,
  loadGameState,
  saveGameState,
  toPublicRoomState,
} from './utils/gameLogic';
import {
  clearSpotifyTokens,
  fetchSpotifyProfile,
  getSpotifyClientId,
  handleSpotifyCallback,
  loadSpotifyTokens,
  startSpotifyLogin,
  type SpotifyUserProfile,
} from './services/spotify';
import {
  checkOnlineBackendAvailable,
  connectToRoom,
  generateRoomCode,
  type ControllerAction,
  type RoomConnection,
} from './services/realtime';
import { useSpotifyPlayer } from './hooks/useSpotifyPlayer';
import { useItunesPlayer } from './hooks/useItunesPlayer';
import { SetupScreen } from './screens/SetupScreen';
import { GameScreen, type ActiveTurnMedia } from './screens/GameScreen';
import { RevealScreen } from './screens/RevealScreen';
import { VictoryScreen } from './screens/VictoryScreen';
import { ControllerScreen } from './screens/ControllerScreen';

const SCREEN_TRANSITION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.22, ease: 'easeOut' as const },
};

export function App() {
  const [state, setState] = useState<GameState | null>(() => loadGameState());
  const [playMode, setPlayMode] = useState<PlayMode>('local');

  const [audioProvider, setAudioProvider] = useState<AudioProvider>('itunes');
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);
  const [spotifyProfile, setSpotifyProfile] = useState<SpotifyUserProfile | null>(null);
  const [spotifyLoading, setSpotifyLoading] = useState(false);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);

  // Online Realtime & active turn media refs
  const roomConnRef = useRef<RoomConnection | null>(null);
  const activeMediaRef = useRef<ActiveTurnMedia>({ provider: 'itunes' });
  const stateRef = useRef<GameState | null>(state);
  const lobbyPlayersRef = useRef<LobbyPlayer[]>([]);

  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayer[]>([]);
  const [onlineStatus, setOnlineStatus] = useState<string | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  // Controller-only state
  const [controllerId, setControllerId] = useState<string>('');
  const [controllerName, setControllerName] = useState<string>('');
  const [remoteRoomState, setRemoteRoomState] = useState<PublicRoomState | null>(null);

  const spotifyConfigured = Boolean(getSpotifyClientId());
  const [onlineConfigured, setOnlineConfigured] = useState(false);

  useEffect(() => {
    let cancelled = false;
    checkOnlineBackendAvailable().then((ok) => {
      if (!cancelled) setOnlineConfigured(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  stateRef.current = state;
  lobbyPlayersRef.current = lobbyPlayers;

  // Persistent players at App level so audio continues smoothly into RevealScreen
  const spotifyPlayerEnabled =
    playMode !== 'online-player' &&
    Boolean(spotifyProfile) &&
    (state ? state.audioProvider === 'spotify' : audioProvider === 'spotify');

  const spotifyPlayer = useSpotifyPlayer(spotifyPlayerEnabled);
  const itunesPlayer = useItunesPlayer();

  useEffect(() => {
    if (playMode === 'local') {
      if (state) {
        saveGameState(state);
      } else {
        clearGameState();
      }
    }
  }, [state, playMode]);

  useEffect(() => {
    if (playMode !== 'online-host' || !roomConnRef.current || !roomCode) return;
    roomConnRef.current.sendState({
      roomState: state ? toPublicRoomState(roomCode, state) : null,
      lobbyPlayers,
    });
  }, [state, lobbyPlayers, playMode, roomCode]);

  useEffect(() => {
    return () => {
      roomConnRef.current?.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initSpotify() {
      setSpotifyLoading(true);
      try {
        const callback = await handleSpotifyCallback();
        if (cancelled) return;

        if (callback.error) {
          setSpotifyError(callback.error);
          setSpotifyLoading(false);
          return;
        }

        const tokens = loadSpotifyTokens();
        if (!tokens) {
          setSpotifyLoading(false);
          return;
        }

        const profile = await fetchSpotifyProfile();
        if (cancelled) return;

        setSpotifyProfile(profile);
        setSpotifyError(null);
        setAudioProvider('spotify');
      } catch (err) {
        if (cancelled) return;
        clearSpotifyTokens();
        setSpotifyProfile(null);
        setAudioProvider('itunes');
        setSpotifyError(
          err instanceof Error
            ? err.message
            : 'Tu sesión de Spotify ha expirado. Vuelve a conectar.'
        );
      } finally {
        if (!cancelled) setSpotifyLoading(false);
      }
    }

    initSpotify();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleConnectSpotify = async () => {
    setSpotifyError(null);
    try {
      await startSpotifyLogin();
    } catch (err) {
      setSpotifyError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión en Spotify.'
      );
    }
  };

  const handleDisconnectSpotify = () => {
    clearSpotifyTokens();
    setSpotifyProfile(null);
    setSpotifyError(null);
    setAudioProvider('itunes');
  };

  const handleSelectPosition = useCallback((position: number) => {
    setState((prev) => {
      if (!prev) return prev;
      const clearConflictingSteal =
        prev.stealAttempt && prev.stealAttempt.position === position
          ? null
          : prev.stealAttempt;
      return {
        ...prev,
        selectedPosition: position,
        stealAttempt: clearConflictingSteal,
      };
    });
  }, []);

  const handleSetSteal = useCallback((steal: StealAttempt | null) => {
    setState((prev) => (prev ? { ...prev, stealAttempt: steal } : prev));
  }, []);

  const handleConfirmTurn = useCallback(
    (artworkUrl?: string) => {
      const prev = stateRef.current;
      if (!prev || !prev.currentSong || prev.selectedPosition === null) return;

      const activePlayer = prev.players[prev.currentPlayerIndex];
      const song = prev.currentSong;
      const activeCorrect = isPlacementCorrect(
        activePlayer.timeline,
        song.year,
        prev.selectedPosition
      );

      const steal = prev.stealAttempt;
      const stealCorrect =
        !activeCorrect &&
        steal !== null &&
        isPlacementCorrect(activePlayer.timeline, song.year, steal.position);

      const someoneWonCard = activeCorrect || stealCorrect;

      // Audio behavior on RevealScreen:
      // - Hit (active or steal): keep playing in background!
      // - Miss (nobody got it): fade-out iTunes or pause Spotify!
      if (!someoneWonCard) {
        if (activeMediaRef.current.provider === 'spotify') {
          spotifyPlayer.pause();
        } else {
          itunesPlayer.fadeOutAndPause(450);
        }
      }

      const resolvedArtwork = artworkUrl ?? activeMediaRef.current.artworkUrl;
      const cardWinnerId = activeCorrect
        ? activePlayer.id
        : stealCorrect && steal
          ? steal.playerId
          : null;

      const isSolo = prev.players.length === 1;
      const updatedPlayers = prev.players.map((player) => {
        let tokens = player.tokens;
        let timeline = player.timeline;
        let hits = player.hits ?? 0;
        let misses = player.misses ?? 0;
        let currentStreak = player.currentStreak ?? 0;
        let bestStreak = player.bestStreak ?? 0;

        if (steal && player.id === steal.playerId) {
          tokens = Math.max(0, tokens - 1);
        }

        if (player.id === activePlayer.id) {
          if (activeCorrect) {
            hits += 1;
            currentStreak += 1;
            bestStreak = Math.max(bestStreak, currentStreak);
          } else {
            misses += 1;
            currentStreak = 0;
          }
        }

        if (player.id === cardWinnerId) {
          timeline = insertCardSorted(timeline, { song, artworkUrl: resolvedArtwork });
        }

        return {
          ...player,
          tokens,
          timeline,
          hits,
          misses,
          currentStreak,
          bestStreak,
        };
      });

      if (isSolo) {
        const soloWinnerId =
          updatedPlayers[0].timeline.length >= prev.goal
            ? updatedPlayers[0].id
            : null;
        setState({
          ...prev,
          phase: 'reveal',
          players: updatedPlayers,
          finalRoundActive: false,
          suddenDeathPlayerIds: null,
          winnerId: soloWinnerId,
          lastOutcome: {
            song,
            artworkUrl: resolvedArtwork,
            activePlayerId: activePlayer.id,
            activePosition: prev.selectedPosition,
            activeCorrect,
            winnerPlayerId: cardWinnerId,
            bonusTokenClaimed: false,
          },
        });
        return;
      }

      const reachedGoal = updatedPlayers.some((p) => p.timeline.length >= prev.goal);
      const finalRoundActive = prev.finalRoundActive || reachedGoal;
      const roundFinished = isEndOfCurrentRound(prev);

      const roundEval =
        roundFinished && (finalRoundActive || prev.suddenDeathPlayerIds)
          ? evaluateRoundResult(
              updatedPlayers,
              prev.goal,
              prev.startingPlayerIndex,
              prev.suddenDeathPlayerIds
            )
          : { winnerId: null, tiedIds: [] };

      setState({
        ...prev,
        phase: 'reveal',
        players: updatedPlayers,
        finalRoundActive,
        winnerId: roundEval.winnerId,
        lastOutcome: {
          song,
          artworkUrl: resolvedArtwork,
          activePlayerId: activePlayer.id,
          activePosition: prev.selectedPosition,
          activeCorrect,
          steal: steal
            ? {
                playerId: steal.playerId,
                position: steal.position,
                correct: stealCorrect,
              }
            : undefined,
          winnerPlayerId: cardWinnerId,
          bonusTokenClaimed: false,
        },
      });
    },
    [itunesPlayer, spotifyPlayer]
  );

  const handleHostIncomingAction = useCallback(
    (action: ControllerAction) => {
      if (action.type === 'player:join') {
        setLobbyPlayers((prev) => {
          if (prev.some((p) => p.id === action.player.id) || prev.length >= 8) {
            return prev;
          }
          return [...prev, action.player];
        });
        return;
      }

      if (action.type === 'player:request_sync') {
        const conn = roomConnRef.current;
        if (conn) {
          conn.sendState({
            roomState: stateRef.current
              ? toPublicRoomState(conn.roomCode, stateRef.current)
              : null,
            lobbyPlayers: lobbyPlayersRef.current,
          });
        }
        return;
      }

      const current = stateRef.current;
      if (!current || current.phase !== 'playing') return;
      const activePlayer = current.players[current.currentPlayerIndex];

      if (action.type === 'player:select_position') {
        if (activePlayer?.id === action.playerId) {
          handleSelectPosition(action.position);
        }
        return;
      }

      if (action.type === 'player:confirm_turn') {
        if (activePlayer?.id === action.playerId && current.selectedPosition !== null) {
          handleConfirmTurn(activeMediaRef.current.artworkUrl);
        }
        return;
      }

      if (action.type === 'player:steal') {
        const stealer = current.players.find((p) => p.id === action.playerId);
        const allowedInSuddenDeath =
          !current.suddenDeathPlayerIds ||
          current.suddenDeathPlayerIds.includes(action.playerId);
        if (
          stealer &&
          stealer.id !== activePlayer?.id &&
          stealer.tokens >= 1 &&
          allowedInSuddenDeath
        ) {
          handleSetSteal({ playerId: action.playerId, position: action.position });
        }
        return;
      }

      if (action.type === 'player:cancel_steal') {
        if (current.stealAttempt?.playerId === action.playerId) {
          handleSetSteal(null);
        }
      }
    },
    [handleConfirmTurn, handleSelectPosition, handleSetSteal]
  );

  const handleCreateOnlineRoom = () => {
    setOnlineError(null);
    roomConnRef.current?.close();
    const code = generateRoomCode();
    try {
      const conn = connectToRoom(code, {
        role: 'host',
        onAction: handleHostIncomingAction,
        onStatus: (status, message) => {
          if (status === 'SUBSCRIBED') {
            setOnlineStatus('Sala lista');
          } else if (status === 'CHANNEL_ERROR') {
            setOnlineError(
              message ?? 'No se pudo conectar con Neon PostgreSQL (/api/rooms).'
            );
          }
        },
      });
      roomConnRef.current = conn;
      setRoomCode(code);
      setLobbyPlayers([]);
      setPlayMode('online-host');
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Error al crear la sala online.'
      );
    }
  };

  const handleCloseOnlineRoom = () => {
    itunesPlayer.pause();
    spotifyPlayer.pause();
    roomConnRef.current?.close();
    roomConnRef.current = null;
    setRoomCode(null);
    setLobbyPlayers([]);
    setOnlineStatus(null);
    setOnlineError(null);
    setRemoteRoomState(null);
    setPlayMode('local');
    setState(null);
  };

  const handleJoinOnlineRoom = (code: string, name: string) => {
    setOnlineError(null);
    roomConnRef.current?.close();
    const playerId = `ctrl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalizedCode = code.toUpperCase();

    try {
      const conn = connectToRoom(normalizedCode, {
        role: 'player',
        onState: (payload) => {
          if (payload.lobbyPlayers) {
            setLobbyPlayers(payload.lobbyPlayers);
          }
          if (payload.roomState !== undefined) {
            setRemoteRoomState(payload.roomState);
          }
        },
        onStatus: (status, message) => {
          if (status === 'SUBSCRIBED') {
            setOnlineStatus('Conectado');
            conn.sendAction({
              type: 'player:join',
              player: { id: playerId, name },
            });
          } else if (status === 'CHANNEL_ERROR') {
            setOnlineError(message ?? 'No se pudo conectar con la sala.');
            setPlayMode('local');
            setRoomCode(null);
          }
        },
      });

      roomConnRef.current = conn;
      setRoomCode(normalizedCode);
      setControllerId(playerId);
      setControllerName(name);
      setRemoteRoomState(null);
      setPlayMode('online-player');
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Error al unirse a la sala.'
      );
    }
  };

  const handleStartLocalGame = (
    selectedPacks: GenrePackId[],
    goal: number,
    playerNames: string[],
    provider: AudioProvider,
    yearRange: YearRange,
    popularityFilter: PopularityFilter
  ) => {
    setPlayMode('local');
    const fresh = createInitialGameState(
      selectedPacks,
      goal,
      playerNames,
      provider,
      yearRange,
      popularityFilter
    );
    setState(fresh);
  };

  const handleStartOnlineGame = (
    selectedPacks: GenrePackId[],
    goal: number,
    provider: AudioProvider,
    yearRange: YearRange,
    popularityFilter: PopularityFilter
  ) => {
    if (lobbyPlayers.length < 2) return;
    const fresh = createInitialGameState(
      selectedPacks,
      goal,
      lobbyPlayers,
      provider,
      yearRange,
      popularityFilter
    );
    setState(fresh);
  };

  const handleSkipSong = () => {
    itunesPlayer.pause();
    spotifyPlayer.pause();
    setState((prev) => {
      if (!prev) return prev;
      const nextSong = drawNextSong(
        prev.selectedPacks,
        prev.usedSongIds,
        prev.yearRange,
        prev.popularityFilter
      );
      return {
        ...prev,
        currentSong: nextSong,
        usedSongIds: nextSong
          ? [...prev.usedSongIds, nextSong.id]
          : prev.usedSongIds,
        selectedPosition: null,
        stealAttempt: null,
      };
    });
  };

  const handleSwitchToItunes = () => {
    spotifyPlayer.pause();
    setAudioProvider('itunes');
    setState((prev) => (prev ? { ...prev, audioProvider: 'itunes' } : prev));
  };

  const handleClaimBonusToken = () => {
    setState((prev) => {
      if (!prev || !prev.lastOutcome || prev.lastOutcome.bonusTokenClaimed) {
        return prev;
      }

      const targetId = prev.lastOutcome.activePlayerId;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === targetId ? { ...p, tokens: p.tokens + 1 } : p
        ),
        lastOutcome: {
          ...prev.lastOutcome,
          bonusTokenClaimed: true,
        },
      };
    });
  };

  const handleNextTurn = () => {
    itunesPlayer.pause();
    spotifyPlayer.pause();
    setAutoPlaySignal((n) => n + 1);

    setState((prev) => {
      if (!prev) return prev;

      if (prev.winnerId) {
        return { ...prev, phase: 'victory' };
      }

      const roundFinished = isEndOfCurrentRound(prev);
      let nextPlayerIndex = (prev.currentPlayerIndex + 1) % prev.players.length;
      let nextSuddenDeathIds = prev.suddenDeathPlayerIds;
      let nextSuddenDeathTurnIndex = prev.suddenDeathTurnIndex;

      if (roundFinished && (prev.finalRoundActive || prev.suddenDeathPlayerIds)) {
        const { winnerId, tiedIds } = evaluateRoundResult(
          prev.players,
          prev.goal,
          prev.startingPlayerIndex,
          prev.suddenDeathPlayerIds
        );

        if (winnerId) {
          return { ...prev, phase: 'victory', winnerId };
        }

        if (tiedIds.length >= 2) {
          nextSuddenDeathIds = tiedIds;
          nextSuddenDeathTurnIndex = 0;
          const idx = prev.players.findIndex((p) => p.id === tiedIds[0]);
          nextPlayerIndex = idx >= 0 ? idx : prev.startingPlayerIndex;
        }
      } else if (prev.suddenDeathPlayerIds && prev.suddenDeathPlayerIds.length > 0) {
        nextSuddenDeathTurnIndex = prev.suddenDeathTurnIndex + 1;
        const nextId = prev.suddenDeathPlayerIds[nextSuddenDeathTurnIndex];
        const idx = prev.players.findIndex((p) => p.id === nextId);
        if (idx >= 0) {
          nextPlayerIndex = idx;
        }
      }

      const nextSong = drawNextSong(
        prev.selectedPacks,
        prev.usedSongIds,
        prev.yearRange,
        prev.popularityFilter
      );

      return {
        ...prev,
        phase: 'playing',
        currentPlayerIndex: nextPlayerIndex,
        starterPlayerName: undefined,
        suddenDeathPlayerIds: nextSuddenDeathIds,
        suddenDeathTurnIndex: nextSuddenDeathTurnIndex,
        currentSong: nextSong,
        usedSongIds: nextSong
          ? [...prev.usedSongIds, nextSong.id]
          : prev.usedSongIds,
        selectedPosition: null,
        stealAttempt: null,
        lastOutcome: null,
      };
    });
  };

  const handleToggleRevealAudio = async () => {
    const media = activeMediaRef.current;
    if (media.provider === 'spotify' && media.spotifyUri) {
      await spotifyPlayer.playOrToggleUri(media.spotifyUri);
      return;
    }
    await itunesPlayer.togglePlay();
  };

  const handleResetGame = () => {
    itunesPlayer.pause();
    spotifyPlayer.pause();
    setState(null);
  };

  const revealAudioIsPlaying =
    activeMediaRef.current.provider === 'spotify'
      ? spotifyPlayer.isPlaying
      : itunesPlayer.isPlaying;

  const revealCanToggleAudio =
    activeMediaRef.current.provider === 'spotify'
      ? Boolean(activeMediaRef.current.spotifyUri && spotifyPlayer.isReady)
      : itunesPlayer.hasAudio;

  let screenKey = 'setup';
  let screenContent: React.ReactNode = null;

  if (playMode === 'online-player' && roomCode) {
    screenKey = `controller-${remoteRoomState?.phase ?? 'lobby'}`;
    screenContent = (
      <ControllerScreen
        roomCode={roomCode}
        playerId={controllerId}
        playerName={controllerName}
        connectionStatus={onlineStatus}
        lobbyPlayers={lobbyPlayers}
        roomState={remoteRoomState}
        onSelectPosition={(position) => {
          roomConnRef.current?.sendAction({
            type: 'player:select_position',
            playerId: controllerId,
            position,
          });
        }}
        onConfirmTurn={() => {
          roomConnRef.current?.sendAction({
            type: 'player:confirm_turn',
            playerId: controllerId,
          });
        }}
        onSetSteal={(steal) => {
          if (steal) {
            roomConnRef.current?.sendAction({
              type: 'player:steal',
              playerId: controllerId,
              position: steal.position,
            });
          } else {
            roomConnRef.current?.sendAction({
              type: 'player:cancel_steal',
              playerId: controllerId,
            });
          }
        }}
        onLeaveRoom={handleCloseOnlineRoom}
      />
    );
  } else if (!state || state.phase === 'setup') {
    screenKey = 'setup';
    screenContent = (
      <SetupScreen
        audioProvider={audioProvider}
        onChangeAudioProvider={setAudioProvider}
        spotifyConfigured={spotifyConfigured}
        spotifyProfile={spotifyProfile}
        spotifyLoading={spotifyLoading}
        spotifyError={spotifyError}
        onConnectSpotify={handleConnectSpotify}
        onDisconnectSpotify={handleDisconnectSpotify}
        onlineConfigured={onlineConfigured}
        hostRoomCode={playMode === 'online-host' ? roomCode : null}
        lobbyPlayers={lobbyPlayers}
        onlineStatus={onlineStatus}
        onlineError={onlineError}
        onCreateOnlineRoom={handleCreateOnlineRoom}
        onCloseOnlineRoom={handleCloseOnlineRoom}
        onJoinOnlineRoom={handleJoinOnlineRoom}
        onStartLocalGame={handleStartLocalGame}
        onStartOnlineGame={handleStartOnlineGame}
      />
    );
  } else if (state.phase === 'victory') {
    screenKey = 'victory';
    const winner =
      state.players.find((p) => p.id === state.winnerId) ?? state.players[0];
    screenContent = (
      <VictoryScreen
        winner={winner}
        players={state.players}
        onNewGame={handleResetGame}
      />
    );
  } else if (state.phase === 'reveal' && state.lastOutcome) {
    screenKey = `reveal-${state.lastOutcome.song.id}`;
    const roundFinished = isEndOfCurrentRound(state);
    const pendingTie =
      !state.winnerId &&
      roundFinished &&
      (state.finalRoundActive || Boolean(state.suddenDeathPlayerIds));
    const nextLabel = state.winnerId
      ? undefined
      : pendingTie
        ? 'Ir a Muerte súbita'
        : state.suddenDeathPlayerIds
          ? 'Siguiente turno (Muerte súbita)'
          : state.finalRoundActive
            ? 'Siguiente turno (Ronda final)'
            : undefined;

    screenContent = (
      <RevealScreen
        outcome={state.lastOutcome}
        players={state.players}
        hasWinner={Boolean(state.winnerId)}
        nextButtonLabel={nextLabel}
        isAudioPlaying={revealAudioIsPlaying}
        canToggleAudio={revealCanToggleAudio}
        onToggleAudio={handleToggleRevealAudio}
        onClaimBonusToken={handleClaimBonusToken}
        onNextTurn={handleNextTurn}
      />
    );
  } else {
    screenKey = `playing-${state.currentPlayerIndex}-${state.currentSong?.id ?? 'none'}`;
    screenContent = (
      <GameScreen
        state={state}
        spotifyPlayer={spotifyPlayer}
        itunesPlayer={itunesPlayer}
        autoPlaySignal={autoPlaySignal}
        hostRoomCode={playMode === 'online-host' ? roomCode : null}
        onSelectPosition={handleSelectPosition}
        onSetSteal={handleSetSteal}
        onConfirmTurn={handleConfirmTurn}
        onTurnMediaReady={(media) => {
          activeMediaRef.current = media;
        }}
        onSkipSong={handleSkipSong}
        onSwitchToItunes={handleSwitchToItunes}
        onReconnectSpotify={handleConnectSpotify}
        onResetGame={handleResetGame}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        <motion.div
          key={screenKey}
          initial={SCREEN_TRANSITION.initial}
          animate={SCREEN_TRANSITION.animate}
          exit={SCREEN_TRANSITION.exit}
          transition={SCREEN_TRANSITION.transition}
        >
          {screenContent}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

export default App;
