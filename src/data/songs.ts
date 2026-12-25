import rawSongs from './songs.json';
import type { PackInfo, PopularityFilter, Song } from '../types';

export const PACKS: PackInfo[] = [
  {
    id: 'all',
    name: 'Todos los géneros (Mix Total)',
    subtitle: 'Mezcla completa de los 12 packs',
    accent: 'amber',
  },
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

export const POPULARITY_THRESHOLDS: Record<PopularityFilter, number> = {
  all: 0,
  popular: 75,
  mega: 85,
};

export const SONGS: Song[] = rawSongs as Song[];
