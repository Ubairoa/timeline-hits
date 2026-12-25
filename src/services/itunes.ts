import type { Song, TrackMedia } from '../types';

const mediaCache = new Map<string, TrackMedia | null>();

interface ITunesResult {
  previewUrl?: string;
  artworkUrl100?: string;
}

interface ITunesResponse {
  resultCount: number;
  results: ITunesResult[];
}

export async function fetchTrackMedia(song: Song, signal?: AbortSignal): Promise<TrackMedia | null> {
  if (mediaCache.has(song.id)) {
    return mediaCache.get(song.id) ?? null;
  }

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(song.query)}&entity=song&limit=1`;
    const response = await fetch(url, { signal });
    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as ITunesResponse;
    const item = data.results?.[0];

    if (!item?.previewUrl) {
      mediaCache.set(song.id, null);
      return null;
    }

    const artworkUrl = item.artworkUrl100
      ? item.artworkUrl100.replace('100x100bb', '600x600bb')
      : '';

    const media: TrackMedia = {
      previewUrl: item.previewUrl,
      artworkUrl,
    };

    mediaCache.set(song.id, media);
    return media;
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw err;
    }
    return null;
  }
}

export function getCachedTrackMedia(songId: string): TrackMedia | null | undefined {
  return mediaCache.get(songId);
}
