import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SONGS_PATH = path.join(ROOT_DIR, 'src', 'data', 'songs.json');

const MB_USER_AGENT = 'TimelineHitsYearAuditor/1.0 (https://github.com/Ubairoa/timeline-hits)';

const COMPILATION_OR_REISSUE_REGEX =
  /\b(greatest hits|best of|anthology|collection|essential|éxitos|exitos|recopilatorio|now that's what i call|hits of|ultimate|definitive|gold|platinum|superhits|playlist|compilation|top 100|100 hits|party hits|club hits|summer hits|lo mejor de|grandes éxitos|grandes exitos|anniversary|deluxe|remaster(?:ed)?|live|unplugged|karaoke|tribute|cover|box set|complete|retrospective|legacy|chronicle|singles|very best|all time|number ones|#1s|1s|hits collection|radio edit)\b/i;

const EXCLUDE_TRACK_REGEX =
  /\b(karaoke|tribute|cover|instrumental|live|acoustic|acústico|remix|demo|medley|lullaby|piano version|orchestral|8-bit)\b/i;

const CLASSIC_PACKS = new Set([
  'clasicos_60_70',
  'disco_funk',
  'rock',
  'rnb_soul',
  'rock_espanol',
  'pop_espanol',
  'pop_internacional',
  'bandas_sonoras',
]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s*[-–—]\s*(remix|remaster(?:ed)?|live|radio|single|mono|stereo|edit|version|acoustic|acustico|from\s).*$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeArtist(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^the\s+/, '')
    .replace(/\b(feat\.?|ft\.?|featuring|with)\b.*$/i, '')
    .split(',')[0]
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function artistsMatch(a, b) {
  const na = normalizeArtist(a);
  const nb = normalizeArtist(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) {
    return true;
  }
  return false;
}

function titlesMatch(a, b) {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (!na || !nb) return false;
  return na === nb;
}

function extractYear(dateStr) {
  if (!dateStr) return null;
  const m = String(dateStr).match(/^(\d{4})/);
  if (!m) return null;
  const y = Number(m[1]);
  if (y < 1950 || y > 2026) return null;
  return y;
}

async function fetchJson(url, headers = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers });
      if (res.status === 429 || res.status === 503) {
        await sleep(1600 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      if (attempt < retries) await sleep(900 * (attempt + 1));
    }
  }
  return null;
}

async function lookupEarliestYearItunes(song) {
  const isSoundtrack = song.pack === 'bandas_sonoras';
  const query = `${song.artist} ${song.title}`;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=25`;
  const data = await fetchJson(url);
  const results = data?.results ?? [];

  let earliestStudio = null;
  let earliestAny = null;

  for (const r of results) {
    if (!r.trackName || !r.artistName || !r.releaseDate) continue;
    if (EXCLUDE_TRACK_REGEX.test(r.trackName)) continue;
    if (!titlesMatch(song.title, r.trackName)) continue;
    if (!artistsMatch(song.artist, r.artistName)) continue;

    const year = extractYear(r.releaseDate);
    if (!year) continue;

    const album = r.collectionName || '';
    const isComp =
      COMPILATION_OR_REISSUE_REGEX.test(album) ||
      (!isSoundtrack && /\bsoundtrack\b/i.test(album));

    if (!isComp) {
      if (earliestStudio === null || year < earliestStudio) {
        earliestStudio = year;
      }
    }
    if (earliestAny === null || year < earliestAny) {
      earliestAny = year;
    }
  }

  return {
    year: earliestStudio ?? earliestAny,
    isStudio: earliestStudio !== null,
  };
}

async function lookupEarliestYearMusicBrainz(song) {
  const isSoundtrack = song.pack === 'bandas_sonoras';
  const cleanTitle = song.title.replace(/"/g, '').trim();
  const cleanArtist = song.artist.replace(/"/g, '').trim();
  const query = `recording:"${cleanTitle}" AND artist:"${cleanArtist}"`;
  const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(query)}&fmt=json&limit=10`;

  const data = await fetchJson(url, {
    'User-Agent': MB_USER_AGENT,
    Accept: 'application/json',
  });

  const recordings = data?.recordings ?? [];
  let earliestStudio = null;
  let earliestFirstRelease = null;

  for (const rec of recordings) {
    if ((rec.score ?? 0) < 75) continue;
    if (EXCLUDE_TRACK_REGEX.test(rec.title || '')) continue;
    if (!titlesMatch(song.title, rec.title)) continue;

    const creditArtists = (rec['artist-credit'] ?? [])
      .map((ac) => ac.name || ac.artist?.name || '')
      .filter(Boolean);
    const matchesArtist = creditArtists.some((a) => artistsMatch(song.artist, a));
    if (!matchesArtist) continue;

    const firstDateYear = extractYear(rec['first-release-date']);
    if (firstDateYear) {
      if (earliestFirstRelease === null || firstDateYear < earliestFirstRelease) {
        earliestFirstRelease = firstDateYear;
      }
    }

    for (const rel of rec.releases ?? []) {
      const relYear = extractYear(rel.date);
      if (!relYear) continue;

      const rg = rel['release-group'] ?? {};
      const secondary = (rg['secondary-types'] ?? []).map((s) => String(s).toLowerCase());
      const relTitle = rel.title || '';

      const isBadType =
        secondary.includes('compilation') ||
        secondary.includes('live') ||
        secondary.includes('remix') ||
        (!isSoundtrack && secondary.includes('soundtrack'));

      const isBadTitle =
        COMPILATION_OR_REISSUE_REGEX.test(relTitle) ||
        (!isSoundtrack && /\bsoundtrack\b/i.test(relTitle));

      if (!isBadType && !isBadTitle) {
        if (earliestStudio === null || relYear < earliestStudio) {
          earliestStudio = relYear;
        }
      }
    }
  }

  return earliestStudio ?? earliestFirstRelease;
}

function needsMusicBrainzCheck(song, itunesRes, forceAllMb) {
  if (forceAllMb) return true;
  if (!itunesRes.year) return true;
  if (!itunesRes.isStudio) return true;
  const bestSoFar = Math.min(song.year, itunesRes.year);
  if (song.pack === 'clasicos_60_70' && bestSoFar >= 1982) return true;
  if (song.pack === 'disco_funk' && bestSoFar >= 1995) return true;
  if (CLASSIC_PACKS.has(song.pack) && bestSoFar >= 2005) return true;
  return false;
}

const CANONICAL_ORIGINAL_YEARS = new Map([
  ['every breath you take::police', 1983],
  ['billie jean::michael jackson', 1982],
  ['like a prayer::madonna', 1989],
  ['november rain::guns n roses', 1991],
  ['money for nothing::dire straits', 1985],
  ['child in time::deep purple', 1970],
  ['don t stop believin::journey', 1981],
  ['i am what i am::gloria gaynor', 1983],
  ['give it up::kc the sunshine band', 1982],
  ['isn t she lovely::stevie wonder', 1976],
  ['i got you::james brown', 1965],
  ['sex machine::james brown', 1970],
  ['hit the road jack::ray charles', 1961],
  ['move on up::curtis mayfield', 1970],
  ['don t you::simple minds', 1985],
  ['everytime we touch::cascada', 2005],
  ['hey jude::beatles', 1968],
  ['yellow submarine::beatles', 1966],
  ['surfin u s a::beach boys', 1963],
  ['california dreamin::mamas the papas', 1965],
  ['fortunate son::creedence clearwater revival', 1969],
  ['heroes::david bowie', 1977],
  ['under pressure::queen', 1981],
  ['the sound of silence::simon garfunkel', 1964],
  ['run rudolph run::chuck berry', 1958],
  ['everywhere::fleetwood mac', 1987],
  ['little lies::fleetwood mac', 1987],
]);

function applyCanonicalOverrides(songs) {
  const fixed = [];
  for (const song of songs) {
    const key = `${normalizeTitle(song.title)}::${normalizeArtist(song.artist)}`;
    const canonical = CANONICAL_ORIGINAL_YEARS.get(key);
    if (canonical && song.year !== canonical) {
      fixed.push({
        title: song.title,
        artist: song.artist,
        oldYear: song.year,
        newYear: canonical,
      });
      song.year = canonical;
    }
  }
  return fixed;
}

async function main() {
  if (process.argv.includes('--apply-overrides')) {
    const raw = await fs.readFile(SONGS_PATH, 'utf8');
    const songs = JSON.parse(raw);
    const fixed = applyCanonicalOverrides(songs);
    await fs.writeFile(SONGS_PATH, JSON.stringify(songs, null, 2) + '\n', 'utf8');
    for (const c of fixed) {
      console.log(`  [override] ${c.title} — ${c.artist}: ${c.oldYear} -> ${c.newYear}`);
    }
    console.log(`Applied ${fixed.length} canonical overrides.`);
    return;
  }

  const forceAllMb = process.argv.includes('--all-mb');
  const raw = await fs.readFile(SONGS_PATH, 'utf8');
  const songs = JSON.parse(raw);

  console.log(`[fix-years] Auditing ${songs.length} songs...`);

  const itunesResults = new Array(songs.length);
  const CONCURRENCY = 5;

  for (let i = 0; i < songs.length; i += CONCURRENCY) {
    const slice = songs.slice(i, i + CONCURRENCY);
    const batch = await Promise.all(slice.map((s) => lookupEarliestYearItunes(s)));
    for (let j = 0; j < batch.length; j++) {
      itunesResults[i + j] = batch[j];
    }
    if ((i + CONCURRENCY) % 100 === 0 || i + CONCURRENCY >= songs.length) {
      console.log(
        `  [iTunes] Checked ${Math.min(i + CONCURRENCY, songs.length)}/${songs.length}`
      );
    }
    await sleep(160);
  }

  const mbIndices = [];
  for (let i = 0; i < songs.length; i++) {
    if (needsMusicBrainzCheck(songs[i], itunesResults[i], forceAllMb)) {
      mbIndices.push(i);
    }
  }

  console.log(
    `[MusicBrainz] Deep-checking ${mbIndices.length} candidate songs (~1.1s/req)...`
  );

  const mbYears = new Map();
  for (let k = 0; k < mbIndices.length; k++) {
    const idx = mbIndices[k];
    const song = songs[idx];
    const mbYear = await lookupEarliestYearMusicBrainz(song);
    if (mbYear) {
      mbYears.set(idx, mbYear);
    }
    if ((k + 1) % 25 === 0 || k + 1 === mbIndices.length) {
      console.log(`  [MusicBrainz] Checked ${k + 1}/${mbIndices.length}`);
    }
    await sleep(1100);
  }

  const changes = [];
  for (let i = 0; i < songs.length; i++) {
    const song = songs[i];
    const itYear = itunesResults[i]?.year ?? null;
    const mbYear = mbYears.get(i) ?? null;

    const candidates = [song.year, itYear, mbYear].filter(
      (y) => typeof y === 'number' && y >= 1950 && y <= 2026
    );
    const earliest = Math.min(...candidates);

    if (earliest < song.year) {
      changes.push({
        title: song.title,
        artist: song.artist,
        oldYear: song.year,
        newYear: earliest,
      });
      song.year = earliest;
    }
  }

  const overrideChanges = applyCanonicalOverrides(songs);
  changes.push(...overrideChanges);

  await fs.writeFile(SONGS_PATH, JSON.stringify(songs, null, 2) + '\n', 'utf8');

  console.log('\n=== REPORTE DE CORRECCIÓN DE AÑOS ===');
  for (const c of changes) {
    console.log(`  ${c.title} — ${c.artist}: ${c.oldYear} -> ${c.newYear}`);
  }
  console.log(`Total de canciones modificadas: ${changes.length} / ${songs.length}`);
}

main().catch((err) => {
  console.error('[fix-years] Fatal error:', err);
  process.exit(1);
});
