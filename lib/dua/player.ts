// The one player for duas: press any dua to hear it, or a whole list in order.
// A single audio element is kept and reused, because a phone only lets an
// element play on its own after the listener has pressed play on it once.

import { useSyncExternalStore } from "react";
import { chapterOf, getDua, duaAudioUrl, textOf } from "./index";
import { chapterName } from "./names";
import { pause as pauseListening } from "../listen-engine";
import { readSettings } from "../settings";
import { claimSound } from "../sound-focus";

export interface DuaTrack {
  id: number;
  evening: boolean;
}

export interface DuaPlayerState {
  track: DuaTrack | null;
  playing: boolean;
  status: "idle" | "loading" | "error";
  /** Place in the list being played: 0-based, and how many. */
  at: number;
  of: number;
  /** 0 to 1 through the part being read. */
  progress: number;
  rate: number;
  /** Say the same dua again and again. */
  loop: boolean;
}

export const RATES = [0.75, 1, 1.25, 1.5];

const IDLE: DuaPlayerState = { track: null, playing: false, status: "idle", at: 0, of: 0, progress: 0, rate: 1, loop: false };
let state = IDLE;
let list: DuaTrack[] = [];
let audio: HTMLAudioElement | null = null;
/** The part of the recording to read, in seconds; to 0 = to its end. */
let clip: [number, number] = [0, 0];
/** A recording that has not started by now is not going to. */
const PATIENCE_MS = 20_000;
let patience: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(patch: Partial<DuaPlayerState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const sameTrack = (a: DuaTrack | null, b: DuaTrack | null): boolean => !!a && !!b && a.id === b.id && a.evening === b.evening;

function element(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio();
  a.preload = "auto";
  a.onplaying = () => {
    clearTimeout(patience);
    set({ playing: true, status: "idle" });
  };
  a.onwaiting = () => state.track && wait();
  a.onpause = () => {
    if (a.paused && !a.ended) set({ playing: false, status: state.status === "error" ? "error" : "idle" });
  };
  a.onerror = () => {
    if (state.track) set({ playing: false, status: "error" });
  };
  a.onended = finished;
  a.ontimeupdate = () => {
    const to = clip[1] || a.duration;
    if (clip[1] && a.currentTime >= clip[1]) return finished();
    if (Number.isFinite(to) && to > clip[0]) set({ progress: Math.min(1, Math.max(0, (a.currentTime - clip[0]) / (to - clip[0]))) });
  };
  audio = a;
  return a;
}

function wait(): void {
  set({ status: "loading" });
  clearTimeout(patience);
  patience = setTimeout(() => {
    if (!state.track || state.status !== "loading") return;
    set({ playing: false, status: "error" });
    // Let go of the hanging download, so the next press fetches it afresh.
    audio?.removeAttribute("src");
    audio?.load();
  }, PATIENCE_MS);
}

function finished(): void {
  if (!state.track) return;
  if (state.loop) return start(state.at);
  if (state.at + 1 < list.length) return start(state.at + 1);
  stopDua();
}

function start(i: number): void {
  const track = list[i];
  const dua = track && getDua(track.id);
  if (!dua) return stopDua();
  claimSound(stopDua);
  pauseListening();
  const a = element();
  const text = textOf(dua, track.evening);
  clip = text.clip ?? [0, 0];
  // Take the old recording's last events out of play before moving on.
  a.pause();
  set({ track, at: i, of: list.length, progress: 0, playing: true });
  wait();
  const url = duaAudioUrl(track.id);
  if (a.src !== url || a.error) a.src = url;
  a.playbackRate = state.rate;
  a.defaultPlaybackRate = state.rate;
  const go = () => {
    a.currentTime = clip[0];
  };
  if (a.readyState >= 1) go();
  else if (clip[0] > 0) a.addEventListener("loadedmetadata", go, { once: true });
  const { lang } = readSettings();
  announce(lang === "en" ? text.name : chapterName(chapterOf(dua), lang), i);
  play(a);
}

function play(a: HTMLAudioElement): void {
  const track = state.track;
  void a.play().catch((e: unknown) => {
    // Interrupted by the next track: not an error, and not ours to report.
    if ((e as Error)?.name === "AbortError" || !sameTrack(state.track, track)) return;
    // Not allowed to start by itself (iOS): it waits for a press, nothing is wrong.
    set({ playing: false, status: (e as Error)?.name === "NotAllowedError" ? "idle" : "error" });
  });
}

/** The lock screen and headphone buttons. */
function announce(title: string, i: number): void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  const ms = navigator.mediaSession;
  ms.metadata = new MediaMetadata({ title, artist: "Hisn al-Muslim", album: "Dugsi" });
  ms.setActionHandler("play", toggleDuaPlayback);
  ms.setActionHandler("pause", toggleDuaPlayback);
  ms.setActionHandler("nexttrack", i + 1 < list.length ? nextDua : null);
  ms.setActionHandler("previoustrack", i > 0 ? previousDua : null);
}

/** Give the buttons back: the adhan and the Quran page use them too. */
function unannounce(): void {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;
  ms.metadata = null;
  for (const a of ["play", "pause", "nexttrack", "previoustrack"] as const) ms.setActionHandler(a, null);
}

/** Play a list from one of its duas. A list of one is a dua on its own. */
export function playDuas(tracks: DuaTrack[], from = 0): void {
  list = tracks;
  start(from);
}

/** Press a dua: play it, or pause and carry on if it is the one sounding. */
export function toggleDua(track: DuaTrack): void {
  if (sameTrack(state.track, track) && state.status !== "error") return toggleDuaPlayback();
  playDuas([track]);
}

export function toggleDuaPlayback(): void {
  if (!state.track) return;
  if (state.status === "error") return start(state.at);
  const a = element();
  if (state.playing) return a.pause();
  claimSound(stopDua);
  pauseListening();
  set({ playing: true });
  play(a);
}

export function nextDua(): void {
  if (state.at + 1 < list.length) start(state.at + 1);
}
export function previousDua(): void {
  // Like any player: back to the start first, then to the one before.
  if (state.track) start(state.progress > 0.15 || state.at === 0 ? state.at : state.at - 1);
}

export function setDuaRate(rate: number): void {
  if (audio) {
    audio.playbackRate = rate;
    audio.defaultPlaybackRate = rate;
  }
  set({ rate });
}
export function setDuaLoop(loop: boolean): void {
  set({ loop });
}

export function stopDua(): void {
  list = [];
  clearTimeout(patience);
  if (state.track) {
    set({ ...IDLE, rate: state.rate });
    unannounce();
  }
  audio?.pause();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
export const getDuaPlayer = (): DuaPlayerState => state;
export function useDuaPlayer(): DuaPlayerState {
  return useSyncExternalStore(subscribe, getDuaPlayer, () => IDLE);
}

/** For one dua's own card: changes only when that dua is the one sounding. */
export function useDuaTrack(track: DuaTrack): DuaPlayerState {
  return useSyncExternalStore(
    subscribe,
    () => (sameTrack(state.track, track) ? state : IDLE),
    () => IDLE,
  );
}
