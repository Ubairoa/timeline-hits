import { ALL_GENRE_IDS, POPULARITY_THRESHOLDS, SONGS } from '../data/songs';
import type {
  AudioProvider,
  GameState,
  GenrePackId,
  LobbyPlayer,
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

export function countSongsForPacks(
  selectedPacks: GenrePackId[],
  range: YearRange,
  popularityFilter: PopularityFilter = 'all'
): { matching: number; byPack: Record<GenrePackId, number> } {
  const selectedSet = new Set(selectedPacks);
  const byPack = Object.fromEntries(
    ALL_GENRE_IDS.map((id) => [id, 0])
  ) as Record<GenrePackId, number>;

  let matching = 0;
  for (const song of SONGS) {
    if (!matchesFilters(song, range, popularityFilter)) continue;
    byPack[song.pack] = (byPack[song.pack] ?? 0) + 1;
    if (selectedSet.has(song.pack)) {
      matching++;
    }
  }

  return { matching, byPack };
}

export function drawNextSong(
  selectedPacks: GenrePackId[],
  usedSongIds: string[],
  yearRange: YearRange = DEFAULT_YEAR_RANGE,
  popularityFilter: PopularityFilter = 'all'
): Song | null {
  const used = new Set(usedSongIds);
  const packSet = new Set(selectedPacks);

  const packPool = SONGS.filter(
    (s) =>
      !used.has(s.id) &&
      packSet.has(s.pack) &&
      matchesFilters(s, yearRange, popularityFilter)
  );

  if (packPool.length > 0) {
    return packPool[Math.floor(Math.random() * packPool.length)];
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

export interface TimelineYearGroup {
  year: number;
  cards: TimelineCard[];
  startIndex: number;
  endIndex: number;
}

export function groupTimelineByYear(timeline: TimelineCard[]): TimelineYearGroup[] {
  const groups: TimelineYearGroup[] = [];
  for (let i = 0; i < timeline.length; i++) {
    const card = timeline[i];
    const last = groups[groups.length - 1];
    if (last && last.year === card.song.year) {
      last.cards.push(card);
      last.endIndex = i;
    } else {
      groups.push({
        year: card.song.year,
        cards: [card],
        startIndex: i,
        endIndex: i,
      });
    }
  }
  return groups;
}

export function insertCardSorted(
  timeline: TimelineCard[],
  card: TimelineCard
): TimelineCard[] {
  return [...timeline, card].sort((a, b) => a.song.year - b.song.year);
}

export function getOrderedTurnPlayers(
  players: Player[],
  startingPlayerIndex: number
): Player[] {
  if (players.length === 0) return [];
  const start = ((startingPlayerIndex % players.length) + players.length) % players.length;
  return [...players.slice(start), ...players.slice(0, start)];
}

export function isEndOfCurrentRound(state: {
  players: Player[];
  startingPlayerIndex: number;
  currentPlayerIndex: number;
  suddenDeathPlayerIds: string[] | null;
  suddenDeathTurnIndex: number;
}): boolean {
  if (state.players.length <= 1) return true;
  if (state.suddenDeathPlayerIds && state.suddenDeathPlayerIds.length > 0) {
    return state.suddenDeathTurnIndex >= state.suddenDeathPlayerIds.length - 1;
  }
  return (state.currentPlayerIndex + 1) % state.players.length === state.startingPlayerIndex;
}

export function evaluateRoundResult(
  players: Player[],
  goal: number,
  startingPlayerIndex: number,
  suddenDeathPlayerIds: string[] | null
): { winnerId: string | null; tiedIds: string[] } {
  const ordered = getOrderedTurnPlayers(players, startingPlayerIndex);
  const contenders =
    suddenDeathPlayerIds && suddenDeathPlayerIds.length > 0
      ? ordered.filter((p) => suddenDeathPlayerIds.includes(p.id))
      : ordered.filter((p) => p.timeline.length >= goal);

  if (contenders.length === 0) {
    return { winnerId: null, tiedIds: [] };
  }

  const maxCards = Math.max(...contenders.map((p) => p.timeline.length));
  const leaders = contenders.filter((p) => p.timeline.length === maxCards);

  if (leaders.length === 1) {
    return { winnerId: leaders[0].id, tiedIds: [] };
  }

  return { winnerId: null, tiedIds: leaders.map((p) => p.id) };
}

export function createInitialGameState(
  selectedPacks: GenrePackId[],
  goal: number,
  playerEntries: Array<string | LobbyPlayer>,
  audioProvider: AudioProvider = 'itunes',
  yearRange: YearRange = DEFAULT_YEAR_RANGE,
  popularityFilter: PopularityFilter = 'all'
): GameState {
  const packSet = new Set(selectedPacks);
  const deck = shuffle(
    SONGS.filter(
      (s) => packSet.has(s.pack) && matchesFilters(s, yearRange, popularityFilter)
    )
  );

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
      hits: 0,
      misses: 0,
      currentStreak: 0,
      bestStreak: 0,
    };
  });

  const firstTurnSong = deck.shift() ?? null;
  if (firstTurnSong) {
    usedSongIds.push(firstTurnSong.id);
  }

  const startingIndex =
    players.length > 1 ? Math.floor(Math.random() * players.length) : 0;

  return {
    phase: 'playing',
    audioProvider,
    selectedPacks: [...selectedPacks],
    popularityFilter,
    goal: Math.max(5, goal),
    yearRange,
    players,
    startingPlayerIndex: startingIndex,
    currentPlayerIndex: startingIndex,
    starterPlayerName: players.length > 1 ? players[startingIndex]?.name : undefined,
    finalRoundActive: false,
    suddenDeathPlayerIds: null,
    suddenDeathTurnIndex: 0,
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
    selectedPacks: state.selectedPacks,
    goal: state.goal,
    yearRange: state.yearRange,
    players: state.players,
    startingPlayerIndex: state.startingPlayerIndex,
    currentPlayerIndex: state.currentPlayerIndex,
    starterPlayerName: state.starterPlayerName,
    finalRoundActive: state.finalRoundActive,
    suddenDeathPlayerIds: state.suddenDeathPlayerIds,
    suddenDeathTurnIndex: state.suddenDeathTurnIndex,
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
    const parsed = JSON.parse(raw) as GameState & { packId?: string };
    if (!parsed || !parsed.phase || !Array.isArray(parsed.players)) {
      return null;
    }

    const selectedPacks: GenrePackId[] =
      Array.isArray(parsed.selectedPacks) && parsed.selectedPacks.length > 0
        ? parsed.selectedPacks
        : parsed.packId && parsed.packId !== 'all' && ALL_GENRE_IDS.includes(parsed.packId as GenrePackId)
          ? [parsed.packId as GenrePackId]
          : [...ALL_GENRE_IDS];

    return {
      ...parsed,
      selectedPacks,
      audioProvider: parsed.audioProvider ?? 'itunes',
      popularityFilter: parsed.popularityFilter ?? 'all',
      yearRange: parsed.yearRange ?? DEFAULT_YEAR_RANGE,
      goal: typeof parsed.goal === 'number' && parsed.goal >= 5 ? parsed.goal : 10,
      startingPlayerIndex:
        typeof parsed.startingPlayerIndex === 'number'
          ? parsed.startingPlayerIndex
          : 0,
      finalRoundActive: Boolean(parsed.finalRoundActive),
      suddenDeathPlayerIds: Array.isArray(parsed.suddenDeathPlayerIds)
        ? parsed.suddenDeathPlayerIds
        : null,
      suddenDeathTurnIndex:
        typeof parsed.suddenDeathTurnIndex === 'number'
          ? parsed.suddenDeathTurnIndex
          : 0,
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
