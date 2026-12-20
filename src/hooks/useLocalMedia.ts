"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FacingMode = "user" | "environment";

export interface UseLocalMediaResult {
  localStream: MediaStream | null;
  isMicMuted: boolean;
  isCameraOff: boolean;
  facingMode: FacingMode;
  mediaError: string | null;
  isMediaReady: boolean;
  isSwitchingCamera: boolean;
  toggleMic: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<MediaStreamTrack | null>;
  retryMedia: () => Promise<void>;
  stopMedia: () => void;
}

const buildVideoConstraints = (mode: FacingMode): MediaTrackConstraints => ({
  facingMode: { ideal: mode },
  width: { ideal: 480, max: 640 },
  height: { ideal: 360, max: 480 },
  frameRate: { ideal: 15, max: 24 },
});

export function useLocalMedia(enabled: boolean): UseLocalMediaResult {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [facingMode, setFacingMode] = useState<FacingMode>("user");
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isMediaReady, setIsMediaReady] = useState(false);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const enabledRef = useRef<boolean>(enabled);
  const facingModeRef = useRef<FacingMode>("user");
  const isMicMutedRef = useRef(false);
  const isCameraOffRef = useRef(false);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const stopStream = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => track.stop());
  }, []);

  const stopMedia = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
    setLocalStream(null);
    setIsMediaReady(false);
  }, [stopStream]);

  const acquireStream = useCallback(
    async (mode: FacingMode) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setMediaError(
          "المتصفح لا يدعم الوصول للكاميرا. تأكد من فتح الموقع عبر HTTPS."
        );
        setIsMediaReady(true);
        return;
      }

      setMediaError(null);
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: buildVideoConstraints(mode),
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
            },
          });
        } catch {
          // Fallback to video-only if microphone isn't available
          stream = await navigator.mediaDevices.getUserMedia({
            video: buildVideoConstraints(mode),
            audio: false,
          });
        }

        if (!enabledRef.current) {
          stopStream(stream);
          return;
        }

        stopStream(streamRef.current);

        stream.getAudioTracks().forEach((t) => {
          t.enabled = !isMicMutedRef.current;
        });
        stream.getVideoTracks().forEach((t) => {
          t.enabled = !isCameraOffRef.current;
        });

        streamRef.current = stream;
        setLocalStream(stream);
        setIsMediaReady(true);
      } catch (err) {
        const message =
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "تم رفض إذن الكاميرا أو الميكروفون. فعّل الأذونات من إعدادات المتصفح ثم أعد المحاولة."
            : "تعذر فتح الكاميرا. تأكد أن الكاميرا غير مستخدمة في تطبيق آخر.";
        setMediaError(message);
        setIsMediaReady(true);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const init = async () => {
      if (!active) return;
      await acquireStream(facingModeRef.current);
    };
    void init();

    return () => {
      active = false;
      stopStream(streamRef.current);
      streamRef.current = null;
      setLocalStream(null);
    };
  }, [enabled, acquireStream, stopStream]);

  const toggleMic = useCallback(() => {
    const nextMuted = !isMicMutedRef.current;
    isMicMutedRef.current = nextMuted;
    setIsMicMuted(nextMuted);

    const stream = streamRef.current;
    if (stream) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
  }, []);

  const toggleCamera = useCallback(() => {
    const nextOff = !isCameraOffRef.current;
    isCameraOffRef.current = nextOff;
    setIsCameraOff(nextOff);

    const stream = streamRef.current;
    if (stream) {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = !nextOff;
      });
    }
  }, []);

  const switchCamera = useCallback(async (): Promise<MediaStreamTrack | null> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return null;
    }

    const nextMode: FacingMode =
      facingModeRef.current === "user" ? "environment" : "user";
    setIsSwitchingCamera(true);
    setMediaError(null);

    try {
      const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
        video: buildVideoConstraints(nextMode),
        audio: false,
      });

      const newVideoTrack = videoOnlyStream.getVideoTracks()[0];
      if (!newVideoTrack) return null;

      newVideoTrack.enabled = !isCameraOffRef.current;

      const currentStream = streamRef.current;
      const existingAudioTracks = currentStream
        ? currentStream.getAudioTracks()
        : [];

      if (currentStream) {
        currentStream.getVideoTracks().forEach((t) => t.stop());
      }

      const combinedStream = new MediaStream([
        newVideoTrack,
        ...existingAudioTracks,
      ]);

      facingModeRef.current = nextMode;
      setFacingMode(nextMode);
      streamRef.current = combinedStream;
      setLocalStream(combinedStream);

      return newVideoTrack;
    } catch {
      setMediaError("تعذر تبديل الكاميرا على هذا الجهاز.");
      return null;
    } finally {
      setIsSwitchingCamera(false);
    }
  }, []);

  const retryMedia = useCallback(async () => {
    await acquireStream(facingModeRef.current);
  }, [acquireStream]);

  return {
    localStream,
    isMicMuted,
    isCameraOff,
    facingMode,
    mediaError,
    isMediaReady,
    isSwitchingCamera,
    toggleMic,
    toggleCamera,
    switchCamera,
    retryMedia,
    stopMedia,
  };
}
