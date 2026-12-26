import rawSongs from './songs.json';
import type { GenrePackId, PackInfo, PopularityFilter, Song } from '../types';

export const GENRE_PACKS: PackInfo[] = [
  {
    id: 'pop_internacional',
    name: 'Pop Internacional',
    subtitle: 'Superéxitos globales de todas las épocas',
    accent: 'rose',
  },
  {
    id: 'pop_espanol',
    name: 'Pop Español',
    subtitle: 'Himnos y verbenas para cantar en grupo',
    accent: 'amber',
  },
  {
    id: 'rock',
    name: 'Rock',
    subtitle: 'Riffs legendarios y clásicos de estadio',
    accent: 'orange',
  },
  {
    id: 'rock_espanol',
    name: 'Rock Español',
    subtitle: 'Guitarras míticas en español',
    accent: 'rose',
  },
  {
    id: 'reggaeton_latino',
    name: 'Reggaetón & Latino',
    subtitle: 'Ritmos latinos y hits de fiesta',
    accent: 'emerald',
  },
  {
    id: 'hiphop_rap',
    name: 'Hip-Hop & Rap',
    subtitle: 'Clásicos urbanos y temazos del rap',
    accent: 'violet',
  },
  {
    id: 'electronica_dance',
    name: 'Electrónica & Dance',
    subtitle: 'Pista de baile, EDM y eurodance',
    accent: 'sky',
  },
  {
    id: 'disco_funk',
    name: 'Disco & Funk',
    subtitle: 'Groove, bola de espejos y años 70/80',
    accent: 'amber',
  },
  {
    id: 'rnb_soul',
    name: 'R&B & Soul',
    subtitle: 'Grandes voces y clásicos con alma',
    accent: 'violet',
  },
  {
    id: 'bandas_sonoras',
    name: 'Bandas Sonoras',
    subtitle: 'Temas inolvidables del cine y la TV',
    accent: 'emerald',
  },
  {
    id: 'indie_alternativo',
    name: 'Indie & Alternativo',
    subtitle: 'Festivales, indie español e internacional',
    accent: 'sky',
  },
  {
    id: 'clasicos_60_70',
    name: 'Clásicos 60 & 70',
    subtitle: 'Leyendas eternas de los 60 y 70',
    accent: 'orange',
  },
];

export const ALL_GENRE_IDS: GenrePackId[] = GENRE_PACKS.map((p) => p.id);

export const SONGS: Song[] = rawSongs as Song[];

function getTopPercentileThreshold(songs: Song[], topFraction: number): number {
  if (songs.length === 0) return 0;
  const sorted = songs
    .map((s) => s.popularity ?? 0)
    .sort((a, b) => b - a);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor(sorted.length * topFraction) - 1)
  );
  return sorted[idx];
}

export const POPULARITY_THRESHOLDS: Record<PopularityFilter, number> = {
  all: 0,
  popular: getTopPercentileThreshold(SONGS, 0.7),
  mega: getTopPercentileThreshold(SONGS, 0.35),
};
