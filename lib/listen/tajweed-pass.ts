// Runs the tajweed ear over an attempt's pieces, one at a time and only when
// asked: following the reciter always comes first. What it hears is judged in
// lib/tajweed/piece.ts.

import type { FollowState } from "@/lib/follow/follower";
import { judgePiece, pieceSound, tajweedReport, trimEdges, type PieceTajweed, type TajweedReport } from "@/lib/tajweed/piece";
import type { TajweedMissed } from "@/lib/tajweed/remark";
import type { SoundWord } from "@/lib/tajweed/sound-text";
import { TAJWEED_MODEL, tajweedEar } from "./tajweed-model";

const SR = 16000;
/** Audio kept while the model is still downloading. */
const BACKLOG_SECONDS = 300;

export class TajweedPass {
  /** Placed pieces to judge; `audio` comes when the sound after them is in. */
  private jobs: { id: number; audio: Float32Array | null }[] = [];
  /** Sound of pieces the follower has not placed yet. */
  private early = new Map<number, Float32Array>();
  /** Pieces whose sound was let go before they were placed: nothing to wait for. */
  private dropped = new Set<number>();
  private book = new Map<number, PieceTajweed>();
  running = false;
  private late = false;
  private closed = false;
  private waiters: (() => void)[] = [];

  constructor(
    private readonly sounds: readonly (SoundWord | null)[],
    private readonly munfasil: 2 | 4,
  ) {}

  private get off(): boolean {
    return this.closed || tajweedEar.status === "failed" || !tajweedEar.supported();
  }

  /** A piece was placed: judge it when there is time and its sound is in. */
  add(id: number): void {
    if (this.off || this.dropped.delete(id)) return;
    this.jobs.push({ id, audio: this.early.get(id) ?? null });
    this.early.delete(id);
    this.bound();
  }

  /** The sound of a piece, with some of what lies round it. */
  hear(id: number, audio: Float32Array): void {
    if (this.off) return;
    const job = this.jobs.find((j) => j.id === id);
    if (job) job.audio = audio;
    else this.early.set(id, audio);
    this.bound();
  }

  /** While the model downloads the oldest sound goes first. */
  private bound(): void {
    if (tajweedEar.status === "ready") return;
    let total = 0;
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      total += (this.jobs[i].audio?.length ?? 0) / SR;
      if (total <= BACKLOG_SECONDS) continue;
      this.jobs.splice(0, i + 1);
      break;
    }
    for (const id of [...this.early.keys()].reverse()) {
      total += this.early.get(id)!.length / SR;
      if (total <= BACKLOG_SECONDS) continue;
      this.early.delete(id);
      this.dropped.add(id);
    }
  }

  get waiting(): number {
    return this.jobs.length + (this.running ? 1 : 0);
  }

  /** A waiting piece whose sound is in. */
  get ready(): boolean {
    return this.jobs.some((j) => j.audio);
  }

  private settled(): boolean {
    return this.closed || tajweedEar.status !== "ready" || this.waiting === 0;
  }

  /** Judge the next waiting piece, if the model is free. */
  async step(follow: () => FollowState): Promise<void> {
    if (this.running || this.closed) return;
    const next = tajweedEar.status === "ready" ? this.jobs.findIndex((j) => j.audio) : -1;
    if (next < 0) return this.wake();
    const [job] = this.jobs.splice(next, 1);
    // Gone when a joined piece took its place.
    const piece = follow().pieces.find((p) => p.input.id === job.id);
    const sound = piece && pieceSound(piece, this.sounds);
    if (sound && job.audio!.length <= TAJWEED_MODEL.maxSeconds * SR) {
      this.running = true;
      const lp = await tajweedEar.logProbs(job.audio!);
      this.running = false;
      if (this.closed) return;
      if (lp) this.book.set(job.id, judgePiece(lp, sound, this.munfasil, this.tempoBefore(follow(), job.id)));
    }
    this.wake();
  }

  /** The reciter's own count in the nearest piece before this one. */
  private tempoBefore(follow: FollowState, id: number): number | null {
    let count: number | null = null;
    for (const p of follow.pieces) {
      if (p.input.id === id) break;
      count = this.book.get(p.input.id)?.count ?? count;
    }
    return count;
  }

  /** Let go of whoever waits, if there is nothing left to wait for. */
  wake(): void {
    if (!this.settled()) return;
    const w = this.waiters;
    this.waiters = [];
    w.forEach((f) => f());
  }

  /** Resolves when nothing waits, or after `ms`. */
  finish(ms: number): Promise<void> {
    if (this.settled()) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.late = true;
        resolve();
      }, ms);
      this.waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /** What was found, of the pieces that still stand; null when nothing was. */
  report(follow: FollowState): TajweedReport | null {
    const pieces = follow.pieces;
    const heard = pieces.flatMap((p, i) => {
      const own = this.book.get(p.input.id);
      return own ? [trimEdges(own, p.input, pieces[i - 1]?.input, pieces[i + 1]?.input)] : [];
    });
    const report = tajweedReport(heard);
    return report.places.length ? report : null;
  }

  /** Why nothing was judged, when nothing was. */
  missed(follow: FollowState): TajweedMissed {
    if (tajweedEar.status === "failed" || !tajweedEar.supported()) return "failed";
    if (tajweedEar.status !== "ready") return "loading";
    if (this.late) return "late";
    const placed = follow.pieces.flatMap((p) => p.align?.pairs.map((q) => q.ref) ?? []);
    if (placed.length && placed.every((k) => !this.sounds[k])) return "verse";
    return "unclear";
  }

  close(): void {
    this.closed = true;
    this.jobs = [];
    this.early.clear();
    const w = this.waiters;
    this.waiters = [];
    w.forEach((f) => f());
  }
}
