
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

let activeVideo: HTMLVideoElement | null = null;

function playHomepageVideo(video: HTMLVideoElement) {
  if (activeVideo && activeVideo !== video) {
    activeVideo.pause();
  }

  activeVideo = video;
  video.muted = false;
  video.loop = false;

  video.play().catch((error) => {
    console.warn("Homepage video playback was blocked:", error);
  });
}

export function useHomepageVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) return;

    let isInFocus = false;

    video.muted = false;
    video.loop = false;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (!entry) return;

        isInFocus =
          entry.isIntersecting && entry.intersectionRatio >= 0.35;

        if (isInFocus && !document.hidden) {
          playHomepageVideo(video);
        } else {
          video.pause();

          if (activeVideo === video) {
            activeVideo = null;
          }
        }
      },
      {
        threshold: [0, 0.35],
      }
    );

    const handleVisibilityChange = () => {
      if (document.hidden) {
        video.pause();

        if (activeVideo === video) {
          activeVideo = null;
        }
      } else if (isInFocus) {
        playHomepageVideo(video);
      }
    };

    observer.observe(video);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      observer.disconnect();
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      video.pause();

      if (activeVideo === video) {
        activeVideo = null;
      }
    };
  }, []);

  const togglePlayback = useCallback(async () => {
    const video = videoRef.current;

    if (!video) return;

    if (video.paused) {
      playHomepageVideo(video);
    } else {
      video.pause();

      if (activeVideo === video) {
        activeVideo = null;
      }
    }
  }, []);

  const toggleSound = useCallback(() => {
    const video = videoRef.current;

    if (!video) return;

    const nextSoundState = video.muted;
    video.muted = !nextSoundState;
    setSoundEnabled(nextSoundState);
  }, []);

  return {
    videoRef,
    isPlaying,
    setIsPlaying,
    soundEnabled,
    togglePlayback,
    toggleSound,
  };
}
