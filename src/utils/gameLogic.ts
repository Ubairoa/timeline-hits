import { POPULARITY_THRESHOLDS, SONGS } from '../data/songs';
import type {
  AudioProvider,
  GameState,
  LobbyPlayer,
  PackId,
  Player,
  PopularityFilter,
  PublicRoomState,
  Song,
  TimelineCard,
  YearRange,
} from '../types';

const STORAGE_KEY = 'timeline-hits-state-v1';

export const DEFAULT_YEAR_RANGE: YearRange = { min: 1960, max: 2026 };

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function matchesFilters(
  song: Song,
  range: YearRange,
  popularityFilter: PopularityFilter = 'all'
): boolean {
  const minPop = POPULARITY_THRESHOLDS[popularityFilter] ?? 0;
  return (
    song.year >= range.min &&
    song.year <= range.max &&
    (song.popularity ?? 75) >= minPop
  );
}

export function countSongsForPack(
  packId: PackId,
  range: YearRange,
  popularityFilter: PopularityFilter = 'all'
): { inPack: number; total: number } {
  const matching = SONGS.filter((s) => matchesFilters(s, range, popularityFilter));
  const inPack =
    packId === 'all'
      ? matching.length
      : matching.filter((s) => s.pack === packId).length;
  return {
    inPack,
    total: matching.length,
  };
}

export function drawNextSong(
  packId: PackId,
  usedSongIds: string[],
  yearRange: YearRange = DEFAULT_YEAR_RANGE,
  popularityFilter: PopularityFilter = 'all'
): Song | null {
  const used = new Set(usedSongIds);
  const matching = SONGS.filter(
    (s) => !used.has(s.id) && matchesFilters(s, yearRange, popularityFilter)
  );

  const packPool =
    packId === 'all' ? matching : matching.filter((s) => s.pack === packId);

  if (packPool.length > 0) {
    return packPool[Math.floor(Math.random() * packPool.length)];
  }

  if (matching.length > 0) {
    return matching[Math.floor(Math.random() * matching.length)];
  }

  return null;
}

export function isPlacementCorrect(
  timeline: TimelineCard[],
  year: number,
  position: number
): boolean {
  const prev = position > 0 ? timeline[position - 1].song.year : -Infinity;
  const next = position < timeline.length ? timeline[position].song.year : Infinity;
  return prev <= year && year <= next;
}

export function insertCardSorted(
  timeline: TimelineCard[],
  card: TimelineCard
): TimelineCard[] {
  return [...timeline, card].sort((a, b) => a.song.year - b.song.year);
}

export function createInitialGameState(
  packId: PackId,
  goal: number,
  playerEntries: Array<string | LobbyPlayer>,
  audioProvider: AudioProvider = 'itunes',
  yearRange: YearRange = DEFAULT_YEAR_RANGE,
  popularityFilter: PopularityFilter = 'all'
): GameState {
  const matching = SONGS.filter((s) =>
    matchesFilters(s, yearRange, popularityFilter)
  );
  const packSongs = shuffle(
    packId === 'all' ? matching : matching.filter((s) => s.pack === packId)
  );
  const otherSongs =
    packId === 'all'
      ? []
      : shuffle(matching.filter((s) => s.pack !== packId));
  const deck = [...packSongs, ...otherSongs];

  const usedSongIds: string[] = [];
  const players: Player[] = playerEntries.map((entry, idx) => {
    const starter = deck.shift();
    if (starter) {
      usedSongIds.push(starter.id);
    }
    const id =
      typeof entry === 'string' ? `p-${idx + 1}-${Date.now()}` : entry.id;
    const name = typeof entry === 'string' ? entry.trim() : entry.name.trim();
    return {
      id,
      name,
      tokens: 2,
      timeline: starter ? [{ song: starter }] : [],
    };
  });

  const firstTurnSong = deck.shift() ?? null;
  if (firstTurnSong) {
    usedSongIds.push(firstTurnSong.id);
  }

  const startingIndex =
    players.length > 0 ? Math.floor(Math.random() * players.length) : 0;

  return {
    phase: 'playing',
    audioProvider,
    packId,
    popularityFilter,
    goal: Math.max(5, goal),
    yearRange,
    players,
    currentPlayerIndex: startingIndex,
    starterPlayerName: players[startingIndex]?.name,
    usedSongIds,
    currentSong: firstTurnSong,
    selectedPosition: null,
    stealAttempt: null,
    lastOutcome: null,
    winnerId: null,
  };
}

export function toPublicRoomState(
  roomCode: string,
  state: GameState
): PublicRoomState {
  return {
    roomCode,
    phase: state.phase,
    packId: state.packId,
    goal: state.goal,
    yearRange: state.yearRange,
    players: state.players,
    currentPlayerIndex: state.currentPlayerIndex,
    starterPlayerName: state.starterPlayerName,
    hasCurrentSong: Boolean(state.currentSong),
    currentSongKey: state.currentSong ? state.currentSong.id : null,
    selectedPosition: state.selectedPosition,
    stealAttempt: state.stealAttempt,
    lastOutcome: state.phase === 'reveal' ? state.lastOutcome : null,
    winnerId: state.winnerId,
  };
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.phase || !Array.isArray(parsed.players)) {
      return null;
    }
    return {
      ...parsed,
      audioProvider: parsed.audioProvider ?? 'itunes',
      popularityFilter: parsed.popularityFilter ?? 'all',
      yearRange: parsed.yearRange ?? DEFAULT_YEAR_RANGE,
      goal: typeof parsed.goal === 'number' && parsed.goal >= 5 ? parsed.goal : 10,
    };
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
