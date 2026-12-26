import { useCallback, useEffect, useRef, useState } from 'react';

export interface ItunesPlayerController {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  hasAudio: boolean;
  error: string | null;
  loadUrl: (url: string | null) => void;
  play: (silentOnBlock?: boolean) => Promise<boolean>;
  togglePlay: () => Promise<void>;
  restart: () => Promise<void>;
  pause: () => void;
  fadeOutAndPause: (durationMs?: number) => void;
  clearError: () => void;
}

export function useItunesPlayer(): ItunesPlayerController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeFrameRef = useRef<number | null>(null);
  const loadedUrlRef = useRef<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);
  const [hasAudio, setHasAudio] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancelFade = useCallback(() => {
    if (fadeFrameRef.current !== null) {
      cancelAnimationFrame(fadeFrameRef.current);
      fadeFrameRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.volume = 1;
    }
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(audio.duration || 30);
    };
    const onError = () => {
      if (!loadedUrlRef.current) return;
      setIsPlaying(false);
      setError('No se pudo reproducir el audio. Prueba a cambiar de canción.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audioRef.current = audio;

    return () => {
      cancelFade();
      audio.pause();
      audio.src = '';
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audioRef.current = null;
    };
  }, [cancelFade]);

  const loadUrl = useCallback(
    (url: string | null) => {
      const audio = audioRef.current;
      cancelFade();
      if (!audio) return;

      if (loadedUrlRef.current === url) return;
      loadedUrlRef.current = url;

      audio.pause();
      audio.currentTime = 0;
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(30);
      setError(null);

      if (url) {
        audio.src = url;
        audio.load();
        setHasAudio(true);
      } else {
        audio.removeAttribute('src');
        setHasAudio(false);
      }
    },
    [cancelFade]
  );

  const pause = useCallback(() => {
    cancelFade();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
  }, [cancelFade]);

  const fadeOutAndPause = useCallback(
    (durationMs = 450) => {
      const audio = audioRef.current;
      if (!audio || audio.paused) {
        setIsPlaying(false);
        return;
      }

      cancelFade();
      const startVol = audio.volume;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const ratio = Math.min(1, elapsed / durationMs);
        audio.volume = Math.max(0, startVol * (1 - ratio));

        if (ratio < 1) {
          fadeFrameRef.current = requestAnimationFrame(step);
        } else {
          fadeFrameRef.current = null;
          audio.pause();
          audio.volume = 1;
          setIsPlaying(false);
        }
      };

      fadeFrameRef.current = requestAnimationFrame(step);
    },
    [cancelFade]
  );

  const play = useCallback(
    async (silentOnBlock = false): Promise<boolean> => {
      const audio = audioRef.current;
      if (!audio || !loadedUrlRef.current) return false;

      cancelFade();

      try {
        setError(null);
        if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.1)) {
          audio.currentTime = 0;
        }
        await audio.play();
        setIsPlaying(true);
        return true;
      } catch {
        setIsPlaying(false);
        if (!silentOnBlock) {
          setError('No se pudo reproducir el audio. Prueba a cambiar de canción.');
        }
        return false;
      }
    },
    [cancelFade]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !loadedUrlRef.current) return;

    cancelFade();

    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    await play(false);
  }, [cancelFade, play]);

  const restart = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !loadedUrlRef.current) return;

    cancelFade();
    audio.currentTime = 0;
    setCurrentTime(0);

    try {
      setError(null);
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setError('No se pudo reiniciar el audio.');
    }
  }, [cancelFade]);

  const clearError = useCallback(() => setError(null), []);

  return {
    isPlaying,
    currentTime,
    duration,
    hasAudio,
    error,
    loadUrl,
    play,
    togglePlay,
    restart,
    pause,
    fadeOutAndPause,
    clearError,
  };
}
