export type PackId = 'mix-familiar' | 'pop-espanol' | 'bandas-sonoras';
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
  pack: PackId;
  query: string;
  spotifyUri?: string;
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
  packId: PackId;
  goal: number;
  yearRange: YearRange;
  players: Player[];
  currentPlayerIndex: number;
  starterPlayerName?: string;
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
  packId: PackId;
  goal: number;
  yearRange: YearRange;
  players: Player[];
  currentPlayerIndex: number;
  starterPlayerName?: string;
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
  id: PackId;
  name: string;
  subtitle: string;
  accent: 'amber' | 'rose' | 'emerald';
}
