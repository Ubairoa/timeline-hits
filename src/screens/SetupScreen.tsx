import { useState, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Disc3,
  Flame,
  Gamepad2,
  LogOut,
  Minus,
  Play,
  Plus,
  Radio,
  Smartphone,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import { ALL_GENRE_IDS, GENRE_PACKS } from '../data/songs';
import type {
  AudioProvider,
  GenrePackId,
  LobbyPlayer,
  PackInfo,
  PopularityFilter,
  YearRange,
} from '../types';
import type { SpotifyUserProfile } from '../services/spotify';
import { countSongsForPacks, DEFAULT_YEAR_RANGE } from '../utils/gameLogic';

interface SetupScreenProps {
  audioProvider: AudioProvider;
  onChangeAudioProvider: (provider: AudioProvider) => void;
  spotifyConfigured: boolean;
  spotifyProfile: SpotifyUserProfile | null;
  spotifyLoading: boolean;
  spotifyError: string | null;
  onConnectSpotify: () => void;
  onDisconnectSpotify: () => void;
  supabaseConfigured: boolean;
  hostRoomCode: string | null;
  lobbyPlayers: LobbyPlayer[];
  onlineStatus: string | null;
  onlineError: string | null;
  onCreateOnlineRoom: () => void;
  onCloseOnlineRoom: () => void;
  onJoinOnlineRoom: (roomCode: string, playerName: string) => void;
  onStartLocalGame: (
    selectedPacks: GenrePackId[],
    goal: number,
    playerNames: string[],
    audioProvider: AudioProvider,
    yearRange: YearRange,
    popularityFilter: PopularityFilter
  ) => void;
  onStartOnlineGame: (
    selectedPacks: GenrePackId[],
    goal: number,
    audioProvider: AudioProvider,
    yearRange: YearRange,
    popularityFilter: PopularityFilter
  ) => void;
}

const ACCENT_ACTIVE: Record<PackInfo['accent'], string> = {
  amber: 'border-amber-400 bg-amber-400/15 shadow-[0_0_18px_rgba(251,191,36,0.22)]',
  rose: 'border-rose-400 bg-rose-500/15 shadow-[0_0_18px_rgba(251,113,133,0.22)]',
  emerald: 'border-emerald-400 bg-emerald-500/15 shadow-[0_0_18px_rgba(52,211,153,0.22)]',
  sky: 'border-sky-400 bg-sky-500/15 shadow-[0_0_18px_rgba(56,189,248,0.22)]',
  violet: 'border-violet-400 bg-violet-500/15 shadow-[0_0_18px_rgba(167,139,250,0.22)]',
  orange: 'border-orange-400 bg-orange-500/15 shadow-[0_0_18px_rgba(251,146,60,0.22)]',
};

const ACCENT_BADGE: Record<PackInfo['accent'], string> = {
  amber: 'text-amber-300',
  rose: 'text-rose-300',
  emerald: 'text-emerald-300',
  sky: 'text-sky-300',
  violet: 'text-violet-300',
  orange: 'text-orange-300',
};

const DIFFICULTY_OPTIONS: Array<{
  id: PopularityFilter;
  label: string;
  desc: string;
}> = [
  { id: 'mega', label: 'Fácil', desc: 'Solo temazos' },
  { id: 'popular', label: 'Normal', desc: 'Éxitos populares' },
  { id: 'all', label: 'Todas', desc: 'Catálogo completo' },
];

export function SetupScreen({
  audioProvider,
  onChangeAudioProvider,
  spotifyConfigured,
  spotifyProfile,
  spotifyLoading,
  spotifyError,
  onConnectSpotify,
  onDisconnectSpotify,
  supabaseConfigured,
  hostRoomCode,
  lobbyPlayers,
  onlineStatus,
  onlineError,
  onCreateOnlineRoom,
  onCloseOnlineRoom,
  onJoinOnlineRoom,
  onStartLocalGame,
  onStartOnlineGame,
}: SetupScreenProps) {
  const [modeTab, setModeTab] = useState<'local' | 'online'>(
    hostRoomCode ? 'online' : 'local'
  );
  const [onlineRole, setOnlineRole] = useState<'host' | 'player'>('host');
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [selectedPacks, setSelectedPacks] = useState<GenrePackId[]>(() => [
    ...ALL_GENRE_IDS,
  ]);
  const [popularityFilter, setPopularityFilter] = useState<PopularityFilter>('all');
  const [goal, setGoal] = useState<number>(10);
  const [yearMin, setYearMin] = useState<number>(DEFAULT_YEAR_RANGE.min);
  const [yearMax, setYearMax] = useState<number>(DEFAULT_YEAR_RANGE.max);
  const [players, setPlayers] = useState<string[]>(['Jugador 1', 'Jugador 2']);
  const [newName, setNewName] = useState('');

  const togglePack = (id: GenrePackId) => {
    setSelectedPacks((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const addPlayer = () => {
    const trimmed = newName.trim();
    if (!trimmed || players.length >= 8) return;
    setPlayers((prev) => [...prev, trimmed]);
    setNewName('');
  };

  const updatePlayerName = (index: number, value: string) => {
    setPlayers((prev) => prev.map((name, i) => (i === index ? value : name)));
  };

  const removePlayer = (index: number) => {
    if (players.length <= 1) return;
    setPlayers((prev) => prev.filter((_, i) => i !== index));
  };

  const validLocalPlayers = players.map((p) => p.trim()).filter(Boolean);
  const isOnlineHost = modeTab === 'online' && onlineRole === 'host';
  const isOnlinePlayer = modeTab === 'online' && onlineRole === 'player';

  const yearRangeValid = yearMin <= yearMax && yearMin >= 1950 && yearMax <= 2030;
  const yearRange: YearRange = {
    min: Math.min(yearMin, yearMax),
    max: Math.max(yearMin, yearMax),
  };

  const { matching: matchingSongs, byPack } = countSongsForPacks(
    selectedPacks,
    yearRange,
    popularityFilter
  );

  const difficultyCounts: Record<PopularityFilter, number> = {
    mega: countSongsForPacks(selectedPacks, yearRange, 'mega').matching,
    popular: countSongsForPacks(selectedPacks, yearRange, 'popular').matching,
    all: countSongsForPacks(selectedPacks, yearRange, 'all').matching,
  };

  const goalPercent = ((goal - 5) / (20 - 5)) * 100;

  const activePlayerCount = isOnlineHost
    ? Math.max(2, lobbyPlayers.length)
    : Math.max(1, validLocalPlayers.length);
  const minSongsNeeded = Math.max(goal, activePlayerCount + 1);
  const hasSelectedGenres = selectedPacks.length > 0;
  const hasEnoughSongs =
    hasSelectedGenres && yearRangeValid && matchingSongs >= minSongsNeeded;

  const effectiveProvider: AudioProvider =
    audioProvider === 'spotify' && spotifyProfile ? 'spotify' : 'itunes';

  const canStartLocal = validLocalPlayers.length >= 1 && hasEnoughSongs;
  const canStartOnline =
    Boolean(hostRoomCode) && lobbyPlayers.length >= 2 && hasEnoughSongs;

  const handleCopyCode = async () => {
    if (!hostRoomCode) return;
    try {
      await navigator.clipboard.writeText(hostRoomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const showGameConfig = modeTab === 'local' || isOnlineHost;

  return (
    <div className="min-h-dvh flex flex-col max-w-md mx-auto px-4 pt-6 pb-8">
      <header className="text-center mb-5">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-rose-500 to-fuchsia-600 shadow-[0_0_30px_rgba(251,191,36,0.3)] mb-3">
          <Disc3 className="w-8 h-8 text-zinc-950" />
        </div>
        <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-amber-300 via-rose-300 to-emerald-300 bg-clip-text text-transparent">
          Timeline Hits
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Escucha, ordena los años y gana en familia o en solitario
        </p>
      </header>

      <div className="space-y-6 flex-1">
        {/* Mode Selector: Local vs Online */}
        <section>
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-800">
            <button
              type="button"
              onClick={() => setModeTab('local')}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                modeTab === 'local'
                  ? 'bg-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              Local (1 móvil)
            </button>
            <button
              type="button"
              onClick={() => setModeTab('online')}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                modeTab === 'online'
                  ? 'bg-emerald-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Wifi className="w-4 h-4" />
              Online (Sala)
            </button>
          </div>
        </section>

        {/* Online Role & Lobby */}
        {modeTab === 'online' && (
          <section className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-3.5">
            {!supabaseConfigured ? (
              <div className="flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <p className="font-bold text-amber-300">
                    Modo Online no configurado
                  </p>
                  <p className="mt-0.5 text-zinc-300">
                    Añade <code className="text-amber-300">VITE_SUPABASE_URL</code> y{' '}
                    <code className="text-amber-300">VITE_SUPABASE_ANON_KEY</code> en tu{' '}
                    <code className="text-zinc-200">.env</code> para usar salas con Supabase Realtime.
                    El modo <strong>Local</strong> funciona sin configuración.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlineRole('host')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition ${
                      onlineRole === 'host'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    Crear sala (Host)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlineRole('player')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition ${
                      onlineRole === 'player'
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    Unirse (Mando)
                  </button>
                </div>

                {onlineRole === 'host' ? (
                  hostRoomCode ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-950 border border-emerald-400/50">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                            Código de sala
                          </p>
                          <p className="text-3xl font-black tracking-[0.2em] text-zinc-50 leading-none mt-1">
                            {hostRoomCode}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 active:scale-95 transition"
                          >
                            {copiedCode ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copiar
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={onCloseOnlineRoom}
                            className="px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-rose-300 active:scale-95 transition"
                          >
                            Cerrar
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs font-bold text-zinc-400 mb-1.5">
                          <span>Jugadores conectados ({lobbyPlayers.length}/8)</span>
                          <span className="text-emerald-400">
                            {onlineStatus ?? 'En vivo'}
                          </span>
                        </div>
                        {lobbyPlayers.length === 0 ? (
                          <p className="text-xs text-zinc-500 bg-zinc-950/60 border border-dashed border-zinc-800 rounded-xl p-3 text-center">
                            Esperando a que los jugadores entren con el código{' '}
                            <strong className="text-zinc-200">{hostRoomCode}</strong>...
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {lobbyPlayers.map((p) => (
                              <span
                                key={p.id}
                                className="px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-200"
                              >
                                {p.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Este dispositivo será el <strong>Host</strong>: reproducirá la música con
                        Spotify o iTunes y enviará la partida a los móviles de los jugadores.
                      </p>
                      <button
                        type="button"
                        onClick={onCreateOnlineRoom}
                        className="w-full py-3 rounded-xl font-extrabold text-sm bg-emerald-400 text-zinc-950 active:scale-[0.98] transition"
                      >
                        Crear sala y generar código
                      </button>
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Introduce el código de 4 letras que aparece en la pantalla del Host para usar tu
                      móvil como mando.
                    </p>
                    <input
                      type="text"
                      value={joinCode}
                      maxLength={4}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Código (ej. HIT4)"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-3 text-center text-2xl font-black tracking-[0.25em] uppercase text-amber-300 placeholder:text-zinc-600 placeholder:tracking-normal placeholder:text-base focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      value={joinName}
                      maxLength={20}
                      onChange={(e) => setJoinName(e.target.value)}
                      placeholder="Tu nombre"
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-3 text-base font-bold text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      disabled={joinCode.trim().length !== 4 || !joinName.trim()}
                      onClick={() => onJoinOnlineRoom(joinCode.trim(), joinName.trim())}
                      className="w-full py-3.5 rounded-xl font-black text-base bg-gradient-to-r from-amber-400 to-rose-400 text-zinc-950 disabled:opacity-40 active:scale-[0.98] transition"
                    >
                      Unirse a la sala
                    </button>
                  </div>
                )}

                {onlineError && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{onlineError}</span>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* Audio, Multi-Genre Toggles, Popularity, Year Range, Players & Goal */}
        {showGameConfig && (
          <>
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5 px-0.5 inline-flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                Fuente de música {isOnlineHost ? '(solo Host)' : ''}
              </h2>

              <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeAudioProvider('itunes')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
                      effectiveProvider === 'itunes'
                        ? 'bg-amber-400/15 border-amber-400 text-amber-200'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    Solo iTunes (sin login)
                  </button>

                  <button
                    type="button"
                    disabled={!spotifyProfile}
                    onClick={() => onChangeAudioProvider('spotify')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition disabled:opacity-45 ${
                      effectiveProvider === 'spotify'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    Spotify SDK
                  </button>
                </div>

                {spotifyProfile ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800">
                    <div className="min-w-0 flex items-center gap-2">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          spotifyProfile.isPremium ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-100 truncate">
                          {spotifyProfile.displayName}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {spotifyProfile.isPremium
                            ? 'Spotify conectado (fallback automático a iTunes)'
                            : `Plan: ${spotifyProfile.product} (puedes probar el SDK)`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onDisconnectSpotify}
                      aria-label="Desconectar Spotify"
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 text-xs font-bold inline-flex items-center gap-1 active:scale-95 transition shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Salir
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={spotifyLoading || !spotifyConfigured}
                    onClick={onConnectSpotify}
                    className="w-full py-3 rounded-xl font-extrabold text-sm bg-[#1DB954] text-zinc-950 shadow-[0_0_20px_rgba(29,185,84,0.25)] inline-flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.98] transition"
                  >
                    <Disc3 className="w-4 h-4" />
                    {spotifyLoading ? 'Conectando con Spotify...' : 'Conectar con Spotify'}
                  </button>
                )}

                {!spotifyConfigured && (
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    Añade <code className="text-amber-300">VITE_SPOTIFY_CLIENT_ID</code> en{' '}
                    <code className="text-zinc-300">.env</code> para habilitar Spotify, o juega ya en
                    modo <span className="text-amber-300 font-semibold">Solo iTunes</span>.
                  </p>
                )}

                {spotifyError && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs leading-snug">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{spotifyError}</span>
                  </div>
                )}
              </div>
            </section>

            {/* Multi-Genre Toggle Grid */}
            <section>
              <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Géneros ({selectedPacks.length}/{GENRE_PACKS.length})
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPacks([...ALL_GENRE_IDS])}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-amber-300 hover:border-amber-400 active:scale-95 transition"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPacks([])}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-400 hover:text-zinc-200 active:scale-95 transition"
                  >
                    Ninguno
                  </button>
                </div>
              </div>

              <motion.div
                initial="hidden"
                animate="show"
                variants={{
                  hidden: {},
                  show: { transition: { staggerChildren: 0.03 } },
                }}
                className="grid grid-cols-2 gap-2"
              >
                {GENRE_PACKS.map((pack) => {
                  const isActive = selectedPacks.includes(pack.id);
                  const count = byPack[pack.id] ?? 0;
                  return (
                    <motion.button
                      key={pack.id}
                      type="button"
                      aria-pressed={isActive}
                      variants={{
                        hidden: { opacity: 0, y: 8 },
                        show: { opacity: isActive ? 1 : 0.45, y: 0 },
                      }}
                      animate={{ opacity: isActive ? 1 : 0.45 }}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => togglePack(pack.id)}
                      className={`p-3 rounded-2xl border-2 text-left transition-colors flex flex-col justify-between min-h-[76px] ${
                        isActive
                          ? ACCENT_ACTIVE[pack.accent]
                          : 'border-zinc-800/70 bg-zinc-950/60 hover:opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className={`font-extrabold text-xs leading-tight ${
                            isActive ? 'text-zinc-50' : 'text-zinc-400'
                          }`}
                        >
                          {pack.name}
                        </span>
                        <span
                          className={`text-[11px] font-black tabular-nums shrink-0 ${
                            isActive ? ACCENT_BADGE[pack.accent] : 'text-zinc-500'
                          }`}
                        >
                          {count}
                        </span>
                      </div>
                      <span className="text-[10px] text-zinc-400 line-clamp-1 mt-1">
                        {pack.subtitle}
                      </span>
                    </motion.button>
                  );
                })}
              </motion.div>

              {!hasSelectedGenres && (
                <div className="mt-2.5 flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Selecciona al menos un género</span>
                </div>
              )}
            </section>

            {/* Difficulty / Popularity Filter */}
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5 px-0.5 inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Dificultad
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = popularityFilter === opt.id;
                  const count = difficultyCounts[opt.id];
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setPopularityFilter(opt.id)}
                      className={`p-2.5 rounded-xl border text-center transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-400/15 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.18)]'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-xs font-extrabold leading-tight inline-flex items-center justify-center gap-1">
                        <span>{opt.label}</span>
                        <span
                          className={`text-[10px] font-bold tabular-nums ${
                            active ? 'text-amber-300' : 'text-zinc-500'
                          }`}
                        >
                          ({count})
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">
                        {opt.desc}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </section>

            {/* Year range filter */}
            <section>
              <div className="flex items-center justify-between mb-2.5 px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Rango de años
                </h2>
                <span className="text-xs font-bold text-amber-300 tabular-nums">
                  {matchingSongs} canciones
                </span>
              </div>

              <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                      Desde
                    </label>
                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-1 transition-all focus-within:border-amber-400/80 focus-within:ring-2 focus-within:ring-amber-400/20">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={() => setYearMin((y) => Math.max(1950, y - 1))}
                        aria-label="Disminuir año desde"
                        className="w-8 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-amber-300 hover:bg-zinc-900 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </motion.button>
                      <input
                        type="number"
                        min={1950}
                        max={2026}
                        value={yearMin}
                        onChange={(e) => setYearMin(Number(e.target.value) || 1960)}
                        className="no-spinner w-full min-w-0 bg-transparent text-base font-black text-amber-300 text-center tabular-nums focus:outline-none"
                      />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={() => setYearMin((y) => Math.min(2026, y + 1))}
                        aria-label="Aumentar año desde"
                        className="w-8 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-amber-300 hover:bg-zinc-900 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 mb-1.5">
                      Hasta
                    </label>
                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-1 transition-all focus-within:border-amber-400/80 focus-within:ring-2 focus-within:ring-amber-400/20">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={() => setYearMax((y) => Math.max(1950, y - 1))}
                        aria-label="Disminuir año hasta"
                        className="w-8 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-amber-300 hover:bg-zinc-900 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </motion.button>
                      <input
                        type="number"
                        min={1950}
                        max={2026}
                        value={yearMax}
                        onChange={(e) => setYearMax(Number(e.target.value) || 2026)}
                        className="no-spinner w-full min-w-0 bg-transparent text-base font-black text-amber-300 text-center tabular-nums focus:outline-none"
                      />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.86 }}
                        onClick={() => setYearMax((y) => Math.min(2026, y + 1))}
                        aria-label="Aumentar año hasta"
                        className="w-8 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-amber-300 hover:bg-zinc-900 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </div>
                </div>

                {!yearRangeValid && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>El año "Desde" debe ser menor o igual que "Hasta".</span>
                  </div>
                )}

                {yearRangeValid && hasSelectedGenres && !hasEnoughSongs && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs leading-snug">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Solo hay <strong>{matchingSongs}</strong> canciones con estos filtros (se
                      necesitan al menos {minSongsNeeded} para la meta elegida). Activa más géneros,
                      amplía los años o baja la popularidad.
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Local players list (1 to 8) */}
            {modeTab === 'local' && (
              <section>
                <div className="flex items-center justify-between mb-2.5 px-0.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Jugadores ({players.length}/8)
                  </h2>
                  <span className="text-xs text-zinc-500">
                    {players.length === 1 ? 'Modo Solitario' : '1 a 8 · Inicio aleatorio'}
                  </span>
                </div>

                <div className="space-y-2 mb-3">
                  {players.map((name, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={name}
                        maxLength={20}
                        onChange={(e) => updatePlayerName(idx, e.target.value)}
                        placeholder={`Jugador ${idx + 1}`}
                        className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-3 text-base font-semibold text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                      />
                      {players.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePlayer(idx)}
                          aria-label={`Eliminar jugador ${idx + 1}`}
                          className="w-11 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:border-rose-500/50 active:scale-95 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {players.length < 8 && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newName}
                      maxLength={20}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addPlayer();
                        }
                      }}
                      placeholder="Añadir jugador..."
                      className="flex-1 bg-zinc-900/60 border border-dashed border-zinc-700 rounded-xl px-3.5 py-3 text-sm font-medium text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={addPlayer}
                      disabled={!newName.trim()}
                      className="px-4 h-12 rounded-xl bg-zinc-800 border border-zinc-700 text-amber-300 font-bold text-sm inline-flex items-center gap-1 disabled:opacity-40 active:scale-95 transition"
                    >
                      <Plus className="w-4 h-4" />
                      Añadir
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Goal slider (min 5) */}
            <section>
              <div className="flex items-center justify-between mb-2.5 px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Meta para ganar
                </h2>
                <span className="text-xs font-bold text-emerald-400">Mínimo 5</span>
              </div>

              <div className="rounded-2xl bg-zinc-900/80 border border-zinc-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={goal <= 5}
                    onClick={() => setGoal((g) => Math.max(5, g - 1))}
                    aria-label="Reducir meta"
                    className="w-11 h-11 rounded-xl bg-zinc-950 border border-zinc-700 flex items-center justify-center text-zinc-200 disabled:opacity-35 active:scale-95 transition"
                  >
                    <Minus className="w-5 h-5" />
                  </button>

                  <div className="text-center">
                    <motion.span
                      key={goal}
                      initial={{ scale: 0.82, opacity: 0.65 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                      className="inline-block text-3xl font-black text-emerald-400 tabular-nums"
                    >
                      {goal}
                    </motion.span>
                    <span className="block text-xs font-semibold text-zinc-400">
                      canciones
                    </span>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    disabled={goal >= 20}
                    onClick={() => setGoal((g) => Math.min(20, g + 1))}
                    aria-label="Aumentar meta"
                    className="w-11 h-11 rounded-xl bg-zinc-950 border border-zinc-700 flex items-center justify-center text-zinc-200 disabled:opacity-35 transition"
                  >
                    <Plus className="w-5 h-5" />
                  </motion.button>
                </div>

                <input
                  type="range"
                  min={5}
                  max={20}
                  step={1}
                  value={goal}
                  onInput={(e) => setGoal(Number(e.currentTarget.value))}
                  onChange={(e) => setGoal(Number(e.target.value))}
                  aria-label="Número de canciones para ganar"
                  style={
                    {
                      '--slider-percent': `${goalPercent}%`,
                      '--slider-fill': '#34d399',
                    } as CSSProperties
                  }
                  className="custom-slider"
                />
                <div className="flex justify-between text-[10px] font-bold text-zinc-500 px-0.5">
                  <span>5 (Express)</span>
                  <span>10 (Clásico)</span>
                  <span>20 (Maratón)</span>
                </div>
              </div>
            </section>
          </>
        )}
      </div>

      {!isOnlinePlayer && (
        <div className="pt-6 sticky bottom-0 bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent">
          {modeTab === 'local' ? (
            <motion.button
              type="button"
              disabled={!canStartLocal}
              whileHover={canStartLocal ? { scale: 1.02 } : undefined}
              whileTap={canStartLocal ? { scale: 0.97 } : undefined}
              onClick={() =>
                onStartLocalGame(
                  selectedPacks,
                  goal,
                  validLocalPlayers,
                  effectiveProvider,
                  yearRange,
                  popularityFilter
                )
              }
              className="w-full py-4 rounded-2xl font-black text-lg text-zinc-950 bg-gradient-to-r from-amber-400 via-rose-400 to-amber-300 shadow-[0_0_30px_rgba(251,191,36,0.35)] inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-opacity"
            >
              <Play className="w-5 h-5 fill-zinc-950" />
              {!hasSelectedGenres
                ? 'Selecciona al menos un género'
                : validLocalPlayers.length === 1
                  ? `Jugar en solitario (${matchingSongs})`
                  : `Empezar partida (${matchingSongs})`}
            </motion.button>
          ) : (
            <motion.button
              type="button"
              disabled={!canStartOnline}
              whileHover={canStartOnline ? { scale: 1.02 } : undefined}
              whileTap={canStartOnline ? { scale: 0.97 } : undefined}
              onClick={() =>
                onStartOnlineGame(
                  selectedPacks,
                  goal,
                  effectiveProvider,
                  yearRange,
                  popularityFilter
                )
              }
              className="w-full py-4 rounded-2xl font-black text-lg text-zinc-950 bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-400 shadow-[0_0_30px_rgba(52,211,153,0.35)] inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-opacity"
            >
              <Play className="w-5 h-5 fill-zinc-950" />
              {!hasSelectedGenres
                ? 'Selecciona al menos un género'
                : hostRoomCode
                  ? lobbyPlayers.length < 2
                    ? `Esperando jugadores (${lobbyPlayers.length}/2 mín.)`
                    : `Empezar sala (${lobbyPlayers.length} jugadores)`
                  : 'Crea una sala arriba para empezar'}
            </motion.button>
          )}
        </div>
      )}
    </div>
  );
}
