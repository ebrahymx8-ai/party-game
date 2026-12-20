"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase";
import { getIceServers } from "@/lib/constants";
import { normalizeRoomCode } from "@/lib/roomService";

interface SignalDocData {
  offer?: { type: RTCSdpType; sdp: string } | null;
  answer?: { type: RTCSdpType; sdp: string } | null;
  offerId?: string;
  answerForOfferId?: string;
  callerId?: string;
  calleeId?: string;
  updatedAt?: number;
}

interface CandidateDocData {
  candidate: RTCIceCandidateInit;
  offerId: string;
}

interface PeerEntry {
  peerId: string;
  pc: RTCPeerConnection;
  unsubscribers: Unsubscribe[];
  pendingCandidates: RTCIceCandidateInit[];
  activeOfferId: string | null;
  remoteDescriptionSet: boolean;
}

interface UseWebRTCMeshParams {
  roomCode: string;
  myId: string;
  peerIds: string[];
  localStream: MediaStream | null;
  enabled: boolean;
}

export interface UseWebRTCMeshResult {
  remoteStreams: Record<string, MediaStream>;
  connectionStates: Record<string, RTCPeerConnectionState>;
  replaceVideoTrack: (newTrack: MediaStreamTrack) => Promise<void>;
  reconnectPeer: (peerId: string) => void;
  reconnectAllPeers: () => void;
  disconnectAllPeers: () => void;
}

export function useWebRTCMesh({
  roomCode,
  myId,
  peerIds,
  localStream,
  enabled,
}: UseWebRTCMeshParams): UseWebRTCMeshResult {
  const [remoteStreams, setRemoteStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [connectionStates, setConnectionStates] = useState<
    Record<string, RTCPeerConnectionState>
  >({});
  const [reconnectNonce, setReconnectNonce] = useState<Record<string, number>>(
    {}
  );

  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(localStream);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  // Stabilize peer list so room state updates (scores, votes, etc.) never reset WebRTC
  const sortedPeerIdsKey = useMemo(() => {
    return peerIds
      .filter((id) => id && id !== myId)
      .sort()
      .join(",");
  }, [peerIds, myId]);

  const stablePeerIds = useMemo(
    () => (sortedPeerIdsKey ? sortedPeerIdsKey.split(",") : []),
    [sortedPeerIdsKey]
  );

  const cleanupPeer = useCallback((peerId: string) => {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;

    entry.unsubscribers.forEach((unsub) => {
      try {
        unsub();
      } catch {
        // ignore cleanup errors
      }
    });

    try {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    } catch {
      // ignore close errors
    }

    peersRef.current.delete(peerId);

    setRemoteStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });

    setConnectionStates((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const setupPeerConnection = useCallback(
    (peerId: string) => {
      if (!roomCode || !myId || !isFirebaseConfigured()) return;

      cleanupPeer(peerId);

      const db = getFirebaseDb();
      const normalizedCode = normalizeRoomCode(roomCode);
      const [callerId, calleeId] = [myId, peerId].sort();
      const isCaller = myId === callerId;
      const pairId = `${callerId}__${calleeId}`;

      const signalDocRef = doc(db, "rooms", normalizedCode, "signals", pairId);
      const callerCandidatesRef = collection(signalDocRef, "callerCandidates");
      const calleeCandidatesRef = collection(signalDocRef, "calleeCandidates");

      const pc = new RTCPeerConnection({
        iceServers: getIceServers(),
      });
      const isPcClosed = () => pc.signalingState === "closed";

      const entry: PeerEntry = {
        peerId,
        pc,
        unsubscribers: [],
        pendingCandidates: [],
        activeOfferId: null,
        remoteDescriptionSet: false,
      };
      peersRef.current.set(peerId, entry);

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      } else {
        // Receive-only fallback if local device has no camera/mic permissions
        pc.addTransceiver("video", { direction: "recvonly" });
        pc.addTransceiver("audio", { direction: "recvonly" });
      }

      const remoteMediaStream = new MediaStream();

      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          const incomingStream = event.streams[0];
          setRemoteStreams((prev) => ({
            ...prev,
            [peerId]: incomingStream,
          }));
        } else if (event.track) {
          remoteMediaStream.addTrack(event.track);
          setRemoteStreams((prev) => ({
            ...prev,
            [peerId]: remoteMediaStream,
          }));
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        setConnectionStates((prev) => ({
          ...prev,
          [peerId]: state,
        }));
      };

      const flushPendingCandidates = async () => {
        if (!entry.remoteDescriptionSet) return;
        const queued = [...entry.pendingCandidates];
        entry.pendingCandidates = [];
        for (const candidate of queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch {
            // ignore stale candidate errors
          }
        }
      };

      const handleIncomingCandidate = async (
        candidate: RTCIceCandidateInit
      ) => {
        if (pc.signalingState === "closed") return;
        if (!entry.remoteDescriptionSet) {
          entry.pendingCandidates.push(candidate);
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore stale candidate errors
        }
      };

      if (isCaller) {
        const myOfferId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        entry.activeOfferId = myOfferId;

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            void addDoc(callerCandidatesRef, {
              candidate: event.candidate.toJSON(),
              offerId: myOfferId,
            });
          }
        };

        const unsubSignal = onSnapshot(signalDocRef, async (snap) => {
          if (!snap.exists() || pc.signalingState === "closed") return;
          const data = snap.data() as SignalDocData;
          if (
            data.answer &&
            data.answerForOfferId === myOfferId &&
            !entry.remoteDescriptionSet
          ) {
            try {
              await pc.setRemoteDescription(
                new RTCSessionDescription(data.answer)
              );
              entry.remoteDescriptionSet = true;
              await flushPendingCandidates();
            } catch {
              // ignore duplicate answer races
            }
          }
        });

        const unsubCalleeIce = onSnapshot(calleeCandidatesRef, (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === "added") {
              const data = change.doc.data() as CandidateDocData;
              if (data.offerId === myOfferId && data.candidate) {
                void handleIncomingCandidate(data.candidate);
              }
            }
          });
        });

        entry.unsubscribers.push(unsubSignal, unsubCalleeIce);

        void (async () => {
          try {
            const offer = await pc.createOffer();
            if (pc.signalingState === "closed") return;
            await pc.setLocalDescription(offer);
            await setDoc(signalDocRef, {
              offer: { type: offer.type, sdp: offer.sdp ?? "" },
              offerId: myOfferId,
              answer: null,
              answerForOfferId: null,
              callerId,
              calleeId,
              updatedAt: Date.now(),
            });
          } catch {
            // Connection may have been closed mid-offer
          }
        })();
      } else {
        // Callee flow
        const seenCandidateIds = new Set<string>();
        const bufferedOfferCandidates = new Map<
          string,
          RTCIceCandidateInit[]
        >();

        pc.onicecandidate = (event) => {
          if (event.candidate && entry.activeOfferId) {
            void addDoc(calleeCandidatesRef, {
              candidate: event.candidate.toJSON(),
              offerId: entry.activeOfferId,
            });
          }
        };

        const unsubSignal = onSnapshot(signalDocRef, async (snap) => {
          if (!snap.exists() || isPcClosed()) return;
          const data = snap.data() as SignalDocData;
          if (!data.offer || !data.offerId) return;
          if (entry.activeOfferId === data.offerId) return;

          // If caller sent a brand new offerId after a previous handshake, recreate peer cleanly
          if (entry.activeOfferId && entry.activeOfferId !== data.offerId) {
            setReconnectNonce((prev) => ({
              ...prev,
              [peerId]: (prev[peerId] ?? 0) + 1,
            }));
            return;
          }

          entry.activeOfferId = data.offerId;
          try {
            await pc.setRemoteDescription(
              new RTCSessionDescription(data.offer)
            );
            entry.remoteDescriptionSet = true;

            const preBuffered = bufferedOfferCandidates.get(data.offerId) ?? [];
            for (const c of preBuffered) {
              entry.pendingCandidates.push(c);
            }
            bufferedOfferCandidates.delete(data.offerId);
            await flushPendingCandidates();

            const answer = await pc.createAnswer();
            if (isPcClosed()) return;
            await pc.setLocalDescription(answer);

            await updateDoc(signalDocRef, {
              answer: { type: answer.type, sdp: answer.sdp ?? "" },
              answerForOfferId: data.offerId,
              updatedAt: Date.now(),
            });
          } catch {
            // ignore race if peer closed
          }
        });

        const unsubCallerIce = onSnapshot(callerCandidatesRef, (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === "added" && !seenCandidateIds.has(change.doc.id)) {
              seenCandidateIds.add(change.doc.id);
              const data = change.doc.data() as CandidateDocData;
              if (!data.candidate || !data.offerId) return;

              if (entry.activeOfferId === data.offerId) {
                void handleIncomingCandidate(data.candidate);
              } else {
                const list = bufferedOfferCandidates.get(data.offerId) ?? [];
                list.push(data.candidate);
                bufferedOfferCandidates.set(data.offerId, list);
              }
            }
          });
        });

        entry.unsubscribers.push(unsubSignal, unsubCallerIce);
      }
    },
    [roomCode, myId, cleanupPeer]
  );

  // Sync active peers whenever the set of peerIds changes or reconnect is requested
  useEffect(() => {
    if (!enabled || !roomCode || !myId) {
      Array.from(peersRef.current.keys()).forEach((id) => cleanupPeer(id));
      return;
    }

    const activeSet = new Set(stablePeerIds);

    // Tear down peers who left
    Array.from(peersRef.current.keys()).forEach((existingId) => {
      if (!activeSet.has(existingId)) {
        cleanupPeer(existingId);
      }
    });

    // Connect new peers
    stablePeerIds.forEach((peerId) => {
      if (!peersRef.current.has(peerId)) {
        setupPeerConnection(peerId);
      }
    });
  }, [enabled, roomCode, myId, stablePeerIds, cleanupPeer, setupPeerConnection]);

  // Trigger manual peer reconnects cleanly
  useEffect(() => {
    const entries = Object.entries(reconnectNonce);
    if (entries.length === 0) return;
    entries.forEach(([peerId, nonce]) => {
      if (nonce > 0 && stablePeerIds.includes(peerId)) {
        setupPeerConnection(peerId);
      }
    });
  }, [reconnectNonce, stablePeerIds, setupPeerConnection]);

  // Cleanup everything on unmount
  useEffect(() => {
    const map = peersRef.current;
    return () => {
      Array.from(map.keys()).forEach((id) => cleanupPeer(id));
    };
  }, [cleanupPeer]);

  const replaceVideoTrack = useCallback(async (newTrack: MediaStreamTrack) => {
    const tasks: Promise<void>[] = [];
    peersRef.current.forEach((entry) => {
      const sender = entry.pc
        .getSenders()
        .find((s) => s.track?.kind === "video");
      if (sender) {
        tasks.push(sender.replaceTrack(newTrack));
      }
    });
    await Promise.allSettled(tasks);
  }, []);

  const reconnectPeer = useCallback((peerId: string) => {
    setReconnectNonce((prev) => ({
      ...prev,
      [peerId]: (prev[peerId] ?? 0) + 1,
    }));
  }, []);

  const reconnectAllPeers = useCallback(() => {
    setReconnectNonce((prev) => {
      const next = { ...prev };
      stablePeerIds.forEach((peerId) => {
        next[peerId] = (next[peerId] ?? 0) + 1;
      });
      return next;
    });
  }, [stablePeerIds]);

  const disconnectAllPeers = useCallback(() => {
    Array.from(peersRef.current.keys()).forEach((id) => cleanupPeer(id));
  }, [cleanupPeer]);

  return {
    remoteStreams,
    connectionStates,
    replaceVideoTrack,
    reconnectPeer,
    reconnectAllPeers,
    disconnectAllPeers,
  };
}
