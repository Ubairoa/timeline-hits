export type GenrePackId =
  | 'pop_internacional'
  | 'pop_espanol'
  | 'rock'
  | 'rock_espanol'
  | 'reggaeton_latino'
  | 'hiphop_rap'
  | 'electronica_dance'
  | 'disco_funk'
  | 'rnb_soul'
  | 'bandas_sonoras'
  | 'indie_alternativo'
  | 'clasicos_60_70';

export type PackId = 'all' | GenrePackId;
export type PopularityFilter = 'all' | 'popular' | 'mega';
export type AudioProvider = 'itunes' | 'spotify';
export type PlayMode = 'local' | 'online-host' | 'online-player';

export interface YearRange {
  min: number;
  max: number;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  year: number;
  pack: GenrePackId;
  query: string;
  spotifyUri?: string;
  popularity: number;
}

export interface TrackMedia {
  previewUrl: string;
  artworkUrl: string;
}

export interface TimelineCard {
  song: Song;
  artworkUrl?: string;
}

export interface Player {
  id: string;
  name: string;
  tokens: number;
  timeline: TimelineCard[];
  hits?: number;
  misses?: number;
  currentStreak?: number;
  bestStreak?: number;
}

export interface StealAttempt {
  playerId: string;
  position: number;
}

export interface TurnOutcome {
  song: Song;
  artworkUrl?: string;
  activePlayerId: string;
  activePosition: number;
  activeCorrect: boolean;
  steal?: {
    playerId: string;
    position: number;
    correct: boolean;
  };
  winnerPlayerId: string | null;
  bonusTokenClaimed: boolean;
}

export type GamePhase = 'setup' | 'playing' | 'reveal' | 'victory';

export interface GameState {
  phase: GamePhase;
  audioProvider: AudioProvider;
  selectedPacks: GenrePackId[];
  popularityFilter: PopularityFilter;
  goal: number;
  yearRange: YearRange;
  players: Player[];
  startingPlayerIndex: number;
  currentPlayerIndex: number;
  starterPlayerName?: string;
  finalRoundActive: boolean;
  suddenDeathPlayerIds: string[] | null;
  suddenDeathTurnIndex: number;
  usedSongIds: string[];
  currentSong: Song | null;
  selectedPosition: number | null;
  stealAttempt: StealAttempt | null;
  lastOutcome: TurnOutcome | null;
  winnerId: string | null;
}

export interface PublicRoomState {
  roomCode: string;
  phase: GamePhase;
  selectedPacks: GenrePackId[];
  goal: number;
  yearRange: YearRange;
  players: Player[];
  startingPlayerIndex: number;
  currentPlayerIndex: number;
  starterPlayerName?: string;
  finalRoundActive: boolean;
  suddenDeathPlayerIds: string[] | null;
  suddenDeathTurnIndex: number;
  hasCurrentSong: boolean;
  currentSongKey: string | null;
  selectedPosition: number | null;
  stealAttempt: StealAttempt | null;
  lastOutcome: TurnOutcome | null;
  winnerId: string | null;
}

export interface LobbyPlayer {
  id: string;
  name: string;
}

export interface PackInfo {
  id: GenrePackId;
  name: string;
  subtitle: string;
  accent: 'amber' | 'rose' | 'emerald' | 'sky' | 'violet' | 'orange';
}
