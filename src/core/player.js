// Plays a score against the audio clock. Everything on screen reads player.pos(), so seeking and looping stay exact.
import * as A from './audio.js'; import { toBeat, toSec } from './score.js';
export class Player {
  constructor() { this.rate = 1; this.sec = 0; this.on = false; this.loop = null; this.click = false; this.countIn = true; this.mute = {}; this.subs = new Set(); this.score = null; this.media = null; }
  sub(f) { this.subs.add(f); return () => this.subs.delete(f); }
  emit(e = 'state') { this.subs.forEach(f => f(e, this)); }
  load(score, { media = null, keep } = {}) { const s = keep ? Math.min(this.sec, score.dur) : 0; this.pause(); this.score = score; this.media = media; this.sec = s; if (!keep) { this.loop = null; this.mute = {}; } this.emit('load'); return this; }
  /** Position in seconds of the score; negative while counting in. */
  pos() {
    if (!this.on) return this.sec;
    if (this.media) return this.media.currentTime;
    const t = A.now(); while (this.next && t >= this.next.ctx) { this.anchor = this.next; this.next = null; }
    return this.anchor.sec + (t - this.anchor.ctx) * this.rate;
  }
  beat() { if (!this.score) return 0; const p = this.pos(); return p < 0 ? p * this.score.bpm / 60 : toBeat(this.score, p); }
  play() {
    if (!this.score || this.on) return; A.wake(); if (this.sec >= this.score.dur - 0.02) this.sec = this.loop?.[0] || 0;
    this.on = true;
    if (this.media) { this.media.playbackRate = this.rate; this.media.currentTime = this.sec; this.media.play().catch(() => { this.on = false; this.emit(); }); this.timer = setInterval(() => { const p = this.media.currentTime; if (this.loop && p >= this.loop[1]) this.media.currentTime = this.loop[0]; else if (this.media.ended) { this.pause(); this.sec = 0; this.emit('end'); } }, 30); this.emit(); return; }
    const spb = 60 / this.score.bpm, n = this.countIn ? this.score.sig?.[0] || 4 : 0, t0 = A.now() + 0.08;
    for (let i = 0; i < n; i++) A.click(t0 + i * spb / this.rate, i === 0);
    this.anchor = { ctx: t0, sec: this.sec - n * spb }; this.next = null; this.cur = this.sec; this.last = {};
    this.timer = setInterval(() => this.tick(), 25); this.tick(); this.emit();
  }
  pause() { if (!this.on) return; this.sec = Math.max(0, this.pos()); this.on = false; clearInterval(this.timer); this.media?.pause(); for (let s = 1; s <= 6; s++) A.stopString(s); this.emit(); }
  toggle() { this.on ? this.pause() : this.play(); }
  stop() { this.pause(); this.sec = this.loop?.[0] || 0; this.emit(); }
  seek(sec) { const was = this.on; this.pause(); this.sec = Math.max(0, Math.min(sec, this.score?.dur || 0)); if (this.media) this.media.currentTime = this.sec; if (was) { const c = this.countIn; this.countIn = false; this.play(); this.countIn = c; } else this.emit(); }
  setRate(r) { const was = this.on && !this.media; if (was) this.pause(); this.rate = r; if (this.media) this.media.playbackRate = r; if (was) { const c = this.countIn; this.countIn = false; this.play(); this.countIn = c; } else this.emit(); }
  setLoop(a, b) { this.loop = a === null ? null : [a, b]; if (this.on && a !== null && (this.pos() < a || this.pos() > b)) this.seek(a); this.emit(); }
  tick() {
    const ah = A.now() + 0.14, sc = this.score, end = this.loop ? this.loop[1] : sc.dur;
    for (let guard = 0; guard < 8; guard++) {
      const an = this.next || this.anchor, upTo = Math.min(end, an.sec + (ah - an.ctx) * this.rate);
      if (upTo > this.cur) { this.schedule(this.cur, upTo, an); this.cur = upTo; }
      if (this.cur < end - 1e-6) break;
      const endCtx = an.ctx + (end - an.sec) / this.rate;
      if (this.loop) { if (this.next) break; this.next = { ctx: endCtx, sec: this.loop[0] }; this.cur = this.loop[0]; this.emit('loop'); if (endCtx > ah) break; }
      else { if (A.now() > endCtx + 0.25) { this.pause(); this.sec = 0; this.emit('end'); } break; }
    }
  }
  schedule(a, b, an) {
    const sc = this.score, at = s => an.ctx + (s - an.sec) / this.rate;
    for (const tr of sc.tracks) {
      if (this.mute[tr.id]) continue; const ns = tr.notes; let lo = 0, hi = ns.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ns[m].ts < a - 1e-6) lo = m + 1; else hi = m; }
      let strumN = 0, lastT = -1;
      for (let i = lo; i < ns.length && ns[i].ts < b - 1e-6; i++) {
        const n = ns[i], d = n.ds / this.rate; let w = at(n.ts); const v = n.v ?? 0.78;
        if (tr.kind === 'drums') { A.drum(n.m, w, v); continue; }
        if (tr.kind === 'guitar') {
          if (n.strum) { if (n.ts !== lastT) { strumN = 0; lastT = n.ts; } const same = ns.filter(q => q.ts === n.ts); w += (n.up ? n.s - Math.min(...same.map(q => q.s)) : Math.max(...same.map(q => q.s)) - n.s) * 0.011; }
          const key = tr.id + n.s; A.pluck({ s: n.s || 3, f: n.f || 0, m: n.m, when: w, dur: Math.max(0.05, d * 0.98), v, x: n.x, vib: n.vib, from: this.last[key] }); this.last[key] = n.m;
        } else A.tonePlay(tr.kind, n.m, w, d, v);
      }
    }
    if (this.click) { const p = sc.sig?.[0] || 4; for (let q = Math.ceil(toBeat(sc, a) - 1e-6); ; q++) { const s = toSec(sc, q); if (s >= b - 1e-6) break; if (s >= a - 1e-6) A.click(at(s), q % p === 0); } }
  }
}
export const player = new Player();
