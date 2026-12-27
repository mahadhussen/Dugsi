// Runs the tajweed ear over an attempt's pieces, one at a time and only when
// asked: following the reciter always comes first. What it hears is judged in
// lib/tajweed/piece.ts.

import type { FollowState } from "@/lib/follow/follower";
import { judgePiece, pieceSound, tajweedReport, type PieceTajweed, type TajweedReport } from "@/lib/tajweed/piece";
import type { SoundWord } from "@/lib/tajweed/sound-text";
import { TAJWEED_MODEL, tajweedEar } from "./tajweed-model";

const SR = 16000;
/** Audio kept while the model is still downloading. */
const BACKLOG_SECONDS = 300;

export class TajweedPass {
  private jobs: { id: number; audio: Float32Array }[] = [];
  private book = new Map<number, PieceTajweed>();
  running = false;
  private closed = false;
  private waiters: (() => void)[] = [];

  constructor(
    private readonly sounds: readonly (SoundWord | null)[],
    private readonly munfasil: 2 | 4,
  ) {}

  /** A piece was placed: judge it when there is time. */
  add(id: number, audio: Float32Array): void {
    if (this.closed || tajweedEar.status === "failed" || !tajweedEar.supported()) return;
    if (audio.length > TAJWEED_MODEL.maxSeconds * SR) return;
    this.jobs.push({ id, audio });
    let total = 0;
    for (let i = this.jobs.length - 1; i >= 0 && tajweedEar.status !== "ready"; i--) {
      total += this.jobs[i].audio.length / SR;
      if (total > BACKLOG_SECONDS) {
        this.jobs.splice(0, i + 1);
        break;
      }
    }
  }

  get waiting(): number {
    return this.jobs.length + (this.running ? 1 : 0);
  }

  private settled(): boolean {
    return this.closed || tajweedEar.status !== "ready" || this.waiting === 0;
  }

  /** Judge the next waiting piece, if the model is free. */
  async step(follow: () => FollowState): Promise<void> {
    if (this.running || this.closed) return;
    const job = tajweedEar.status === "ready" ? this.jobs.shift() : undefined;
    if (!job) return this.wake();
    // Gone when a joined piece took its place.
    const piece = follow().pieces.find((p) => p.input.id === job.id);
    const sound = piece && pieceSound(piece, this.sounds);
    if (sound) {
      this.running = true;
      const lp = await tajweedEar.logProbs(job.audio);
      this.running = false;
      if (this.closed) return;
      const heard = lp && judgePiece(lp, sound, this.munfasil, this.tempoBefore(follow(), job.id));
      if (heard) this.book.set(job.id, heard);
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
      const timer = setTimeout(resolve, ms);
      this.waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  /** What was found, of the pieces that still stand; null when none was judged. */
  report(follow: FollowState): TajweedReport | null {
    const heard = follow.pieces.map((p) => this.book.get(p.input.id)).filter((p): p is PieceTajweed => !!p);
    return heard.length ? tajweedReport(heard) : null;
  }

  close(): void {
    this.closed = true;
    this.jobs = [];
    const w = this.waiters;
    this.waiters = [];
    w.forEach((f) => f());
  }
}
