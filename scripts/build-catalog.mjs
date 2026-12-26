import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'data', 'songs.json');
const TARGET_PER_PACK = 50;
const MIN_SPOTIFY_POPULARITY = 65;

const HARD_EXCLUDE_TITLE_REGEX =
  /\b(karaoke|tribute|cover|instrumental|sped up|slowed|demo|medley|commentary|re-recorded|unplugged|session|parody|lullaby|piano version|orchestral|8-bit)\b/i;

const VARIANT_TITLE_REGEX =
  /\b(remix|edit|radio edit|live|acoustic|acústico|remaster(?:ed)?|version|club mix|extended|mix|mashup)\b/i;

const COMPILATION_ALBUM_REGEX =
  /\b(greatest hits|best of|anthology|collection|essential|éxitos|exitos|recopilatorio|now that's what i call|hits of|ultimate|definitive|gold|platinum|superhits|playlist|compilation|top 100|100 hits|party hits|club hits|summer hits|lo mejor de|grandes éxitos|grandes exitos|anniversary|deluxe|remaster(?:ed)?|live|unplugged|box set|complete|retrospective|legacy|chronicle|singles|very best|all time|number ones)\b/i;

const PACK_SEEDS = {
  pop_internacional: {
    country: 'US',
    artists: [
      'Michael Jackson', 'Madonna', 'ABBA', 'Whitney Houston', 'Britney Spears',
      'Backstreet Boys', 'Spice Girls', 'Lady Gaga', 'Katy Perry', 'Rihanna',
      'Taylor Swift', 'Bruno Mars', 'Adele', 'Ed Sheeran', 'Dua Lipa',
      'The Weeknd', 'Coldplay', 'Maroon 5', 'Justin Timberlake', 'Beyonce',
      'Sia', 'Billie Eilish', 'Harry Styles', 'Miley Cyrus', 'Cyndi Lauper',
      'George Michael', 'Robbie Williams', 'Kylie Minogue',
    ],
  },
  pop_espanol: {
    country: 'ES',
    artists: [
      'Mecano', 'Hombres G', 'Alaska y Dinarama', 'La Oreja de Van Gogh', 'Estopa',
      'El Canto del Loco', 'Amaral', 'David Bisbal', 'Alejandro Sanz', 'Melendi',
      'Pereza', 'Jarabe de Palo', 'Duncan Dhu', 'Miguel Bose', 'Camilo Sesto',
      'Nino Bravo', 'Rosalia', 'Aitana', 'C. Tangana', 'Morat',
      'Pablo Alboran', 'Dani Martin', 'Fangoria', 'Chayanne', 'Ricky Martin',
      'La Quinta Estacion', 'Camela', 'Raphael',
    ],
  },
  rock: {
    country: 'US',
    artists: [
      'Queen', 'AC/DC', "Guns N' Roses", 'Bon Jovi', 'Nirvana',
      'Metallica', 'Pink Floyd', 'Led Zeppelin', 'The Rolling Stones', 'U2',
      'Red Hot Chili Peppers', 'Foo Fighters', 'Green Day', 'Linkin Park', 'Aerosmith',
      'Dire Straits', 'Eagles', 'Bruce Springsteen', 'Oasis', 'Deep Purple',
      'Scorpions', 'KISS', 'Journey', 'Europe', 'Van Halen',
      'The Police', 'Toto', 'Cranberries',
    ],
  },
  rock_espanol: {
    country: 'ES',
    artists: [
      'Heroes del Silencio', 'Extremoduro', 'Fito & Fitipaldis', 'Marea', 'Loquillo',
      'Los Rodriguez', 'Andres Calamaro', 'Platero y Tu', 'Barricada', 'Ska-P',
      'Mago de Oz', 'Los Secretos', 'Radio Futura', 'Nacha Pop', 'Tequila',
      'La Union', 'Siniestro Total', 'Los Ronaldos', 'Celtas Cortos', 'Dover',
      'Soda Stereo', 'Mana', 'Enanitos Verdes', 'Seguridad Social', 'M-Clan',
      'Los Suaves', 'Rosendo', 'Leiva',
    ],
  },
  reggaeton_latino: {
    country: 'ES',
    artists: [
      'Daddy Yankee', 'Don Omar', 'Wisin & Yandel', 'Bad Bunny', 'J Balvin',
      'Maluma', 'Karol G', 'Ozuna', 'Nicky Jam', 'Luis Fonsi',
      'Rauw Alejandro', 'Feid', 'Quevedo', 'Bizarrap', 'Shakira',
      'Pitbull', 'Enrique Iglesias', 'Marc Anthony', 'Carlos Vives', 'Juanes',
      'Romeo Santos', 'Aventura', 'Sebastian Yatra', 'Tego Calderon', 'Anuel AA',
      'Myke Towers', 'Camilo', 'Manuel Turizo',
    ],
  },
  hiphop_rap: {
    country: 'US',
    artists: [
      'Eminem', 'Dr. Dre', 'Snoop Dogg', '2Pac', 'The Notorious B.I.G.',
      '50 Cent', 'Jay-Z', 'Kanye West', 'Kendrick Lamar', 'Drake',
      'Outkast', 'Cypress Hill', 'Run-D.M.C.', 'Beastie Boys', 'Ice Cube',
      'Wu-Tang Clan', 'Nas', 'Missy Elliott', 'Black Eyed Peas', 'Macklemore',
      'Travis Scott', 'Post Malone', 'Lil Wayne', 'Nelly', 'Violadores del Verso',
      'Kase.O', 'Coolio', 'Fugees',
    ],
  },
  electronica_dance: {
    country: 'US',
    artists: [
      'Daft Punk', 'Avicii', 'David Guetta', 'Calvin Harris', 'Swedish House Mafia',
      'Tiesto', 'Martin Garrix', 'Kygo', 'Marshmello', 'Skrillex',
      'The Prodigy', 'The Chemical Brothers', 'Moby', 'Faithless', 'Darude',
      'Eiffel 65', 'Haddaway', 'Corona', 'Gala', 'Cascada',
      'Bob Sinclar', 'Eric Prydz', 'Disclosure', 'Major Lazer', 'Zedd',
      'Alan Walker', 'Clean Bandit', 'Robin Schulz',
    ],
  },
  disco_funk: {
    country: 'US',
    artists: [
      'Bee Gees', 'Earth Wind & Fire', 'Kool & The Gang', 'Chic', 'Donna Summer',
      'Gloria Gaynor', 'Village People', 'KC and the Sunshine Band', 'Stevie Wonder', 'James Brown',
      'Prince', 'Rick James', 'Diana Ross', 'Sister Sledge', 'Boney M.',
      'Barry White', 'Jamiroquai', 'Lipps Inc.', 'Wild Cherry', 'The Trammps',
      'Commodores', 'Marvin Gaye', 'Jackson 5', 'Funkadelic', 'Parliament',
      'Pointer Sisters', 'Abba', 'Blondie',
    ],
  },
  rnb_soul: {
    country: 'US',
    artists: [
      'Aretha Franklin', 'Otis Redding', 'Sam Cooke', 'Ray Charles', 'Al Green',
      'Bill Withers', 'Nina Simone', 'Etta James', 'Amy Winehouse', 'Alicia Keys',
      'John Legend', 'Usher', 'Ne-Yo', 'TLC', "Destiny's Child",
      'Lauryn Hill', 'Mariah Carey', 'Sade', 'Lionel Richie', 'Frank Ocean',
      'SZA', 'The Temptations', 'Four Tops', 'Curtis Mayfield', 'Luther Vandross',
      'Boyz II Men', 'Mary J. Blige', 'Toni Braxton',
    ],
  },
  bandas_sonoras: {
    country: 'US',
    artists: [
      'John Williams Star Wars', 'Hans Zimmer Interstellar', 'Hans Zimmer Pirates', 'Ennio Morricone',
      'Elton John Circle of Life', 'Celine Dion My Heart Will Go On', 'Survivor Eye of the Tiger',
      'Ray Parker Jr Ghostbusters', 'Kenny Loggins Danger Zone', 'Huey Lewis Power of Love',
      'Bill Medley Time of My Life', 'Smash Mouth All Star', 'Idina Menzel Let It Go',
      'Pharrell Williams Happy', 'Lady Gaga Shallow', 'We Dont Talk About Bruno Encanto',
      'Vangelis Chariots of Fire', 'Berlin Take My Breath Away', 'Simple Minds Dont You',
      'Phil Collins Tarzan', 'Randy Newman Toy Story', 'Henry Mancini Pink Panther',
      'Lalo Schifrin Mission Impossible', 'Harold Faltermeyer Axel F', 'Irene Cara Flashdance',
      'Whitney Houston I Will Always Love You', 'Aerosmith I Dont Want to Miss a Thing',
      'Adele Skyfall', 'Billie Eilish No Time To Die', 'Eminem Lose Yourself',
      'Wiz Khalifa See You Again', 'Justin Timberlake Cant Stop the Feeling',
      'Shakira Try Everything', 'Miguel Remember Me Coco', 'Auli Cravalho How Far Ill Go',
      'Peabo Bryson A Whole New World', 'Angela Lansbury Beauty and the Beast',
      'Samuel E Wright Under the Sea', 'Howard Shore Lord of the Rings',
      'Ramin Djawadi Game of Thrones', 'Danny Elfman Simpsons', 'Alan Silvestri Avengers',
      'Joe Hisaishi Spirited Away', 'Yann Tiersen Amelie', 'Nino Rota Godfather',
      'Chuck Berry You Never Can Tell', 'Dick Dale Misirlou', 'Stealers Wheel Stuck in the Middle',
      'Simon Garfunkel Mrs Robinson', 'Bee Gees Stayin Alive',
    ],
  },
  indie_alternativo: {
    country: 'ES',
    artists: [
      'Arctic Monkeys', 'The Killers', 'The Strokes', 'Radiohead', 'Muse',
      'Franz Ferdinand', 'Arcade Fire', 'Vampire Weekend', 'Tame Impala', 'Foster the People',
      'MGMT', 'Gorillaz', 'Pixies', 'R.E.M.', 'The Smiths',
      'The Cure', 'Vetusta Morla', 'Izal', 'Love of Lesbian', 'Lori Meyers',
      'Supersubmarina', 'Viva Suecia', 'Arde Bogota', 'Shinova', 'Florence + The Machine',
      'Blur', 'Pulp', 'The Verve',
    ],
  },
  clasicos_60_70: {
    country: 'US',
    artists: [
      'The Beatles', 'Elvis Presley', 'The Beach Boys', 'Bob Dylan', 'Creedence Clearwater Revival',
      'Fleetwood Mac', 'Elton John', 'David Bowie', 'Simon & Garfunkel', 'The Doors',
      'Jimi Hendrix', 'Janis Joplin', 'The Mamas & The Papas', 'The Kinks', 'The Who',
      'Chuck Berry', 'Roy Orbison', 'Ben E. King', 'The Supremes', 'Bob Marley',
      'John Lennon', 'Lynyrd Skynyrd', 'Santana', 'Billy Joel', 'Cat Stevens',
      'Neil Diamond', 'The Animals', 'Jefferson Airplane',
    ],
  },
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  try {
    const raw = await fs.readFile(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env optional
  }
}

function normalizeBaseTitle(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s*[-–—]\s*(remix|remaster(?:ed)?|live|radio|single|mono|stereo|edit|version|acoustic|acustico|club\s*mix|extended|mix|mashup|from\s).*$/i, '')
    .replace(/\b(feat\.?|ft\.?|featuring|with)\b.*$/i, '')
    .replace(/\b(remix|radio edit|edit|live|acoustic|acustico|remastered|remaster|version)\b$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizePrimaryArtist(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(feat\.?|ft\.?|featuring|with)\b.*$/i, '')
    .split(',')[0]
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function makeSongDedupeKey(title, artist) {
  return `${normalizeBaseTitle(title)}::${normalizePrimaryArtist(artist)}`;
}

function isVariantTitle(title) {
  return VARIANT_TITLE_REGEX.test(String(title || ''));
}

function cleanDisplayTitle(title) {
  return title
    .replace(/\s*\((?:Remaster(?:ed)?|Radio Edit|Single Version|Album Version|Stereo|Mono|20\d\d Remaster|19\d\d Remaster)[^)]*\)/gi, '')
    .replace(/\s*-\s*(?:Remaster(?:ed)?|Radio Edit|Single Version|Album Version|\d{4}\s+Remaster).*$/i, '')
    .trim();
}

function isExcludedTrack(title, albumName = '') {
  if (HARD_EXCLUDE_TITLE_REGEX.test(title)) return true;
  if (/\b(karaoke|tribute|lullaby|cover)\b/i.test(albumName)) return true;
  return false;
}

function chooseBetterVersion(existing, candidate) {
  const existingIsComp = Boolean(existing.isCompilation);
  const candidateIsComp = Boolean(candidate.isCompilation);

  let bestYear = existing.year;
  let bestIsComp = existingIsComp;
  if (existingIsComp && !candidateIsComp) {
    bestYear = candidate.year;
    bestIsComp = false;
  } else if (existingIsComp === candidateIsComp && candidate.year < existing.year) {
    bestYear = candidate.year;
  }

  const existingVariant = isVariantTitle(existing.rawTitle ?? existing.title);
  const candidateVariant = isVariantTitle(candidate.rawTitle ?? candidate.title);
  const existingPop = existing.popularity ?? 0;
  const candidatePop = candidate.popularity ?? 0;

  let winner = existing;
  if (existingVariant !== candidateVariant) {
    const orig = existingVariant ? candidate : existing;
    const variant = existingVariant ? existing : candidate;
    const origPop = orig.popularity ?? 0;
    const variantPop = variant.popularity ?? 0;
    // Keep remix/variant strictly ONLY if its popularity is greater than the original
    winner = variantPop > origPop ? variant : orig;
  } else if (candidatePop > existingPop) {
    winner = candidate;
  } else if (candidatePop === existingPop && candidate.year < existing.year) {
    winner = candidate;
  }

  return {
    ...winner,
    year: bestYear,
    isCompilation: bestIsComp,
  };
}

function deduplicateCatalog(songs) {
  const byId = new Set();
  const byKey = new Map();
  const removed = [];

  for (const song of songs) {
    if (!song?.id || !song?.title || !song?.artist) continue;
    if (byId.has(song.id)) {
      removed.push({ song, reason: 'duplicate_id' });
      continue;
    }
    byId.add(song.id);

    const key = makeSongDedupeKey(song.title, song.artist);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, song);
    } else {
      const winner = chooseBetterVersion(existing, song);
      const loser = winner.id === existing.id ? song : existing;
      removed.push({ song: loser, kept: winner, reason: 'duplicate_or_variant' });
      byKey.set(key, winner);
    }
  }

  return {
    cleaned: Array.from(byKey.values()),
    removed,
  };
}

function extractYear(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).match(/^(\d{4})/);
  if (!match) return null;
  const year = Number(match[1]);
  if (year < 1950 || year > 2026) return null;
  return year;
}

async function fetchJsonWithRetry(url, options = {}, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options);
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get('retry-after') || '2');
        await sleep((retryAfter + 1) * 1000);
        continue;
      }
      if (!res.ok) {
        if (attempt < retries && res.status >= 500) {
          await sleep(800 * (attempt + 1));
          continue;
        }
        return null;
      }
      return await res.json();
    } catch {
      if (attempt < retries) {
        await sleep(800 * (attempt + 1));
      }
    }
  }
  return null;
}

async function getSpotifyToken() {
  const clientId = process.env.VITE_SPOTIFY_CLIENT_ID || process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const data = await fetchJsonWithRetry('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });

  return data?.access_token ?? null;
}

async function fetchSpotifyTracksForQuery(token, query, limit = 10) {
  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`;
  const data = await fetchJsonWithRetry(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data?.tracks?.items ?? [];
}

async function fetchItunesTracksForQuery(query, country = 'US', limit = 15) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&country=${country}&limit=${limit}`;
  const data = await fetchJsonWithRetry(url);
  return data?.results ?? [];
}

function pickBestEarliestCandidates(rawItems, packId, isSoundtrack) {
  const grouped = new Map();

  for (const item of rawItems) {
    if (!item.title || !item.artist || !item.year) continue;
    if (isExcludedTrack(item.title, item.albumName)) continue;

    const cleanTitle = cleanDisplayTitle(item.title);
    if (!cleanTitle || HARD_EXCLUDE_TITLE_REGEX.test(cleanTitle)) continue;

    const dedupeKey = makeSongDedupeKey(cleanTitle, item.artist);
    if (!dedupeKey || dedupeKey.startsWith('::')) continue;

    const isCompilation = !isSoundtrack && COMPILATION_ALBUM_REGEX.test(item.albumName || '');
    const candidate = {
      ...item,
      rawTitle: item.title,
      title: cleanTitle,
      dedupeKey,
      isCompilation,
    };

    const existing = grouped.get(dedupeKey);
    if (!existing) {
      grouped.set(dedupeKey, candidate);
    } else {
      grouped.set(dedupeKey, chooseBetterVersion(existing, candidate));
    }
  }

  return Array.from(grouped.values()).map((entry) => ({
    ...entry,
    pack: packId,
  }));
}

async function buildPackWithSpotify(token, packId, config, globalDedupe) {
  const isSoundtrack = packId === 'bandas_sonoras';
  const perArtistLimit = isSoundtrack ? 1 : 2;
  const collected = [];

  for (let idx = 0; idx < config.artists.length; idx++) {
    if (collected.length >= TARGET_PER_PACK) break;
    const artistQuery = config.artists[idx];

    const items = await fetchSpotifyTracksForQuery(token, artistQuery, isSoundtrack ? 6 : 10);
    const artistBoost = Math.max(0, 10 - Math.floor(idx / 3));

    const normalized = items
      .filter((t) =>
        typeof t.popularity === 'number' ? t.popularity >= MIN_SPOTIFY_POPULARITY : true
      )
      .map((t, rank) => ({
        id: `sp-${t.id}`,
        title: t.name,
        artist: t.artists?.[0]?.name ?? '',
        year: extractYear(t.album?.release_date),
        albumName: t.album?.name ?? '',
        spotifyUri: t.uri,
        popularity:
          typeof t.popularity === 'number'
            ? t.popularity
            : Math.min(98, Math.max(68, 86 + artistBoost - rank * 3)),
      }));

    const candidates = pickBestEarliestCandidates(normalized, packId, isSoundtrack).sort(
      (a, b) => b.popularity - a.popularity
    );

    let addedForArtist = 0;
    for (const c of candidates) {
      if (collected.length >= TARGET_PER_PACK || addedForArtist >= perArtistLimit) break;
      if (globalDedupe.has(c.dedupeKey)) continue;
      globalDedupe.add(c.dedupeKey);
      collected.push(c);
      addedForArtist++;
    }

    await sleep(60);
  }

  return collected;
}

async function buildPackWithItunes(packId, config, globalDedupe) {
  const isSoundtrack = packId === 'bandas_sonoras';
  const perArtistLimit = isSoundtrack ? 1 : 2;
  const collected = [];

  for (let idx = 0; idx < config.artists.length; idx++) {
    if (collected.length >= TARGET_PER_PACK) break;
    const artistQuery = config.artists[idx];

    const items = await fetchItunesTracksForQuery(
      artistQuery,
      config.country,
      isSoundtrack ? 8 : 18
    );

    const artistBoost = Math.max(0, 12 - Math.floor(idx / 3));
    const normalized = items
      .filter((t) => t.previewUrl && t.trackName && t.artistName)
      .map((t, rank) => ({
        id: `it-${t.trackId}`,
        title: t.trackName,
        artist: t.artistName,
        year: extractYear(t.releaseDate),
        albumName: t.collectionName ?? '',
        spotifyUri: undefined,
        popularity: Math.min(98, Math.max(66, 86 + artistBoost - rank * 2)),
      }));

    const candidates = pickBestEarliestCandidates(normalized, packId, isSoundtrack).sort(
      (a, b) => b.popularity - a.popularity
    );

    let addedForArtist = 0;
    for (const c of candidates) {
      if (collected.length >= TARGET_PER_PACK || addedForArtist >= perArtistLimit) break;
      if (globalDedupe.has(c.dedupeKey)) continue;
      globalDedupe.add(c.dedupeKey);
      collected.push(c);
      addedForArtist++;
    }

    await sleep(140);
  }

  return collected;
}

async function cleanExistingCatalog() {
  const raw = await fs.readFile(OUTPUT_PATH, 'utf8');
  const existingSongs = JSON.parse(raw);
  const { cleaned, removed } = deduplicateCatalog(existingSongs);

  await fs.writeFile(OUTPUT_PATH, JSON.stringify(cleaned, null, 2) + '\n', 'utf8');
  console.log(
    `[clean-catalog] Total original: ${existingSongs.length} | Eliminadas: ${removed.length} | Final: ${cleaned.length}`
  );
  for (const item of removed) {
    console.log(
      `  - Eliminada: "${item.song.title}" - ${item.song.artist} (pop: ${item.song.popularity})` +
        (item.kept
          ? ` -> Conservada: "${item.kept.title}" - ${item.kept.artist} (pop: ${item.kept.popularity})`
          : '')
    );
  }
}

async function resolveEarliestOriginalYear(song) {
  const isSoundtrack = song.pack === 'bandas_sonoras';
  const query = `${song.artist} ${song.title}`;
  const items = await fetchItunesTracksForQuery(query, 'US', 20);
  const targetTitle = normalizeBaseTitle(song.title);
  const targetArtist = normalizePrimaryArtist(song.artist);

  let earliestStudio = null;
  let earliestAny = null;

  for (const r of items) {
    if (!r.trackName || !r.artistName || !r.releaseDate) continue;
    if (HARD_EXCLUDE_TITLE_REGEX.test(r.trackName)) continue;
    if (normalizeBaseTitle(r.trackName) !== targetTitle) continue;
    const ra = normalizePrimaryArtist(r.artistName);
    if (!ra || (ra !== targetArtist && !ra.includes(targetArtist) && !targetArtist.includes(ra))) {
      continue;
    }

    const year = extractYear(r.releaseDate);
    if (!year) continue;

    const album = r.collectionName || '';
    const isComp =
      COMPILATION_ALBUM_REGEX.test(album) ||
      (!isSoundtrack && /\bsoundtrack\b/i.test(album));

    if (!isComp && (earliestStudio === null || year < earliestStudio)) {
      earliestStudio = year;
    }
    if (earliestAny === null || year < earliestAny) {
      earliestAny = year;
    }
  }

  const candidate = earliestStudio ?? earliestAny;
  return candidate && candidate < song.year ? candidate : song.year;
}

async function main() {
  if (process.argv.includes('--clean-only')) {
    await cleanExistingCatalog();
    return;
  }

  await loadEnvFile();

  const spotifyToken = await getSpotifyToken();
  console.log(
    spotifyToken
      ? '[build-catalog] Using Spotify Web API (Client Credentials)'
      : '[build-catalog] SPOTIFY_CLIENT_SECRET not set -> using iTunes Search API fallback'
  );

  const globalDedupe = new Set();
  const allSongs = [];

  for (const [packId, config] of Object.entries(PACK_SEEDS)) {
    let packSongs = spotifyToken
      ? await buildPackWithSpotify(spotifyToken, packId, config, globalDedupe)
      : await buildPackWithItunes(packId, config, globalDedupe);

    if (spotifyToken && packSongs.length < TARGET_PER_PACK) {
      const topUp = await buildPackWithItunes(packId, config, globalDedupe);
      packSongs = [...packSongs, ...topUp].slice(0, TARGET_PER_PACK);
    }

    console.log(`  - ${packId}: ${packSongs.length} songs`);

    for (const song of packSongs) {
      allSongs.push({
        id: song.id,
        title: song.title,
        artist: song.artist,
        year: song.year,
        pack: song.pack,
        query: `${song.artist} ${song.title}`,
        ...(song.spotifyUri ? { spotifyUri: song.spotifyUri } : {}),
        popularity: song.popularity,
      });
    }
  }

  const { cleaned, removed } = deduplicateCatalog(allSongs);
  console.log('[build-catalog] Cross-checking earliest original release years...');
  for (let i = 0; i < cleaned.length; i += 5) {
    const batch = cleaned.slice(i, i + 5);
    const years = await Promise.all(batch.map((s) => resolveEarliestOriginalYear(s)));
    for (let j = 0; j < batch.length; j++) {
      batch[j].year = years[j];
    }
    await sleep(120);
  }

  await fs.writeFile(OUTPUT_PATH, JSON.stringify(cleaned, null, 2) + '\n', 'utf8');
  console.log(
    `[build-catalog] Saved ${cleaned.length} songs to src/data/songs.json (removed ${removed.length} duplicates/variants)`
  );
}

main().catch((err) => {
  console.error('[build-catalog] Fatal error:', err);
  process.exit(1);
});
