#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ILHADO E LASCADO -- procedural soundtrack engine (music beds + sound effects).

Everything is synthesised with numpy + scipy: no samples, no downloads, no network.

Usage
-----
  python3 soundtrack.py cues.json out.wav     render a cue file
  python3 soundtrack.py --demo out_demo.wav   every bed (6 s) + every sfx (0.5 s gaps), prints a
                                              level table and writes demo_cues.json next to the wav
  python3 soundtrack.py --list                list bed / sfx names with natural lengths

Output: 48 kHz, stereo, 16-bit PCM WAV, integrated loudness ~ -15 LUFS (BS.1770 gated),
true peak <= -1 dBFS (4x oversampled look-ahead limiter).

Cue schema (times in seconds, absolute)
---------------------------------------
{
  "duration": 116.0,
  "beds": [{"name": "party_funk", "t0": 0.0, "t1": 27.4, "gain_db": -8,
            "fade_in": 0.3, "fade_out": 0.05, "muffle": [[15.0, 20.6]]},
           {"name": "mystery_drone", "t0": 95.0, "t1": 108.0, "ramp": [0.3, 1.0]}],
  "sfx":  [{"name": "pop", "t": 3.2, "gain_db": -10},
           {"name": "cloth_flap", "t": 50.0, "gain_db": -12, "dur": 3.0, "pan": -0.3},
           {"name": "logo_hit", "t": 110.0, "anchor": "hit"}]
}
beds: name, t0, t1, gain_db (0), fade_in (0.05), fade_out (0.05),
      muffle [[a, b], ...]  absolute intervals low-passed at ~350 Hz with 0.15 s crossfades,
      ramp [start, end]     intensity 0..1, linear over the bed (density/brightness and
                            level: intensity 0 = -15 dB, 1 = 0 dB).
sfx:  name, t, gain_db (0), pan (-1..1), dur (loop-like sfx only),
      anchor "start" (default: sound starts at t) | "hit" (main transient lands on t).
Levels at gain_db 0 ("already mixed" foreground levels): beds sit at -11..-17 LUFS integrated
(music hotter than ambiences), sfx at -10..-22 LUFS short-term (200 ms) max with peaks capped at
-3 dBFS; typical cue gains are 0..-15 dB. The whole mix is then normalised to ~ -15 LUFS.
Beds are rendered continuously for the whole entry (no loop seams); musical beds are sequenced
from the entry start (party_funk 8 bars @130 BPM, island_ukulele 8 bars @100, outro_tune 8 bars
@120) so musical time never jumps. Same name + same occurrence index -> same audio (seeded).
"""
import sys
import os
import json
import math
import time
import zlib

import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, maximum_filter1d, uniform_filter1d
from scipy.io import wavfile

SR = 48000
NYQ = SR / 2.0
TAU = 2.0 * np.pi


# ----------------------------------------------------------------------------------------------
# basic helpers
# ----------------------------------------------------------------------------------------------
def ns(sec):
    return max(1, int(round(float(sec) * SR)))


def tvec(n):
    return np.arange(n, dtype=np.float64) / SR


def db2a(db):
    return 10.0 ** (np.asarray(db, dtype=np.float64) / 20.0)


def a2db(a):
    return 20.0 * math.log10(max(float(a), 1e-12))


def mtof(m):
    return 440.0 * 2.0 ** ((float(m) - 69.0) / 12.0)


def mkrng(*parts):
    return np.random.default_rng(zlib.crc32('|'.join(str(p) for p in parts).encode()) & 0xFFFFFFFF)


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)) + 1e-30))


def unit(x):
    """scale to unit RMS (keeps the relative modulation inside the signal)."""
    return x / (rms(x) + 1e-12)


def sstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def sanitize(x):
    return np.nan_to_num(np.asarray(x, dtype=np.float64), nan=0.0, posinf=0.0, neginf=0.0)


# ----------------------------------------------------------------------------------------------
# filters
# ----------------------------------------------------------------------------------------------
_SOS = {}


def _butter(kind, f, order):
    key = (kind, f, order)
    s = _SOS.get(key)
    if s is None:
        if kind == 'bandpass':
            lo, hi = max(f[0], 10.0), min(f[1], NYQ * 0.92)
            s = signal.butter(order, [lo, hi], btype='bandpass', fs=SR, output='sos')
        else:
            s = signal.butter(order, min(max(f, 5.0), NYQ * 0.92), btype=kind, fs=SR, output='sos')
        _SOS[key] = s
    return s


def lp(x, f, order=2):
    return signal.sosfilt(_butter('lowpass', float(f), order), x, axis=-1)


def hp(x, f, order=2):
    return signal.sosfilt(_butter('highpass', float(f), order), x, axis=-1)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(_butter('bandpass', (float(lo), float(hi)), order), x, axis=-1)


def lp0(x, f, order=4):
    """zero-phase low-pass (used for the muffle crossfade so dry/filtered stay phase aligned)."""
    return signal.sosfiltfilt(_butter('lowpass', float(f), order), x, axis=-1)


def _rbj(kind, f0, q, gain_db=0.0):
    w0 = TAU * min(float(f0), NYQ * 0.95) / SR
    cw, sw = math.cos(w0), math.sin(w0)
    al = sw / (2.0 * q)
    if kind == 'bp':                      # constant 0 dB peak gain band-pass
        b = [al, 0.0, -al]
        a = [1.0 + al, -2.0 * cw, 1.0 - al]
    else:                                 # peaking EQ
        A = 10.0 ** (gain_db / 40.0)
        b = [1.0 + al * A, -2.0 * cw, 1.0 - al * A]
        a = [1.0 + al / A, -2.0 * cw, 1.0 - al / A]
    b = np.array(b) / a[0]
    a = np.array(a) / a[0]
    return np.concatenate([b, a])[None, :]


def reson(x, f0, q):
    return signal.sosfilt(_rbj('bp', f0, q), x, axis=-1)


def peq(x, f0, q, gain_db):
    return signal.sosfilt(_rbj('peak', f0, q, gain_db), x, axis=-1)


def sweep_bp(x, fc, q=2.0, nb=10):
    """Band-pass whose centre follows fc (Hz, per sample). Realised as a smooth crossfade over a
    fixed resonator bank, so there is no zipper noise and no clicks."""
    fc = np.maximum(np.asarray(fc, dtype=np.float64), 20.0)
    lo, hi = float(fc.min()), float(fc.max())
    if hi / lo < 1.05:
        return reson(x, float(np.median(fc)), q)
    cs = np.geomspace(lo, hi, nb)
    lcs = np.log(cs)
    width = (lcs[1] - lcs[0]) * 0.85
    lf = np.log(fc)
    out = np.zeros(np.broadcast_shapes(np.shape(x), np.shape(fc)))
    wsum = np.zeros(np.shape(fc))
    for c, l in zip(cs, lcs):
        w = np.exp(-0.5 * ((lf - l) / width) ** 2)
        if w.max() < 1e-3:
            continue
        out += reson(x, c, q) * w
        wsum = wsum + w
    return out / np.maximum(wsum, 1e-3)


# ----------------------------------------------------------------------------------------------
# noise, control signals, envelopes
# ----------------------------------------------------------------------------------------------
_PK_B = np.array([0.049922035, -0.095993537, 0.050612699, -0.004408786])
_PK_A = np.array([1.0, -2.494956002, 2.017265875, -0.522189400])


def white(rng, n, ch=1):
    return rng.standard_normal((ch, n)) if ch > 1 else rng.standard_normal(n)


def pink(rng, n, ch=1):
    y = signal.lfilter(_PK_B, _PK_A, white(rng, n, ch), axis=-1)
    return y / (np.std(y) + 1e-12)


def brown(rng, n, ch=1):
    y = signal.lfilter([1.0], [1.0, -0.998], white(rng, n, ch), axis=-1)
    y = hp(y, 18.0)
    return y / (np.std(y) + 1e-12)


def ctrl_noise(n, fc, rng, csr=100.0):
    """smooth random control curve (unit std, ~fc Hz bandwidth) at audio rate."""
    m = max(64, int(n / SR * csr) + 16)
    w = rng.standard_normal(m)
    sos = signal.butter(2, min(fc, csr * 0.4), fs=csr, output='sos')
    w = signal.sosfiltfilt(sos, w)
    w = (w - w.mean()) / (w.std() + 1e-12)
    return np.interp(tvec(n), np.arange(m) / csr, w)


def env_perc(n, att=0.002, tau=0.1, hold=0.0):
    """smoothstep attack, optional hold, exponential decay."""
    t = tvec(n)
    a = sstep(t / max(att, 1e-5))
    d = np.exp(-np.maximum(t - att - hold, 0.0) / tau)
    return a * d


def env_ahr(n, att, hold, rel):
    """attack / hold / release with smooth edges (ends at 0)."""
    t = tvec(n)
    a = sstep(t / max(att, 1e-5))
    r = 1.0 - sstep((t - att - hold) / max(rel, 1e-5))
    return a * r


def burst(t, t0, tau, att=0.0005):
    """click-free noise-burst envelope starting at t0."""
    u = t - t0
    return np.clip(u / att, 0.0, 1.0) * np.exp(-np.maximum(u, 0.0) / tau)


def fade(x, fin=0.002, fout=0.01):
    """raised-cosine fade in/out, returns a copy; first and last samples become exactly 0."""
    x = np.array(x, dtype=np.float64, copy=True)
    n = x.shape[-1]
    a = min(ns(fin), n // 2) if fin > 0 else 0
    b = min(ns(fout), n - a) if fout > 0 else 0
    if a > 0:
        x[..., :a] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    if b > 0:
        x[..., n - b:] *= 0.5 + 0.5 * np.cos(np.pi * (np.arange(b) + 1) / b)
    return x


# ----------------------------------------------------------------------------------------------
# oscillators (band-limited)
# ----------------------------------------------------------------------------------------------
def _blep(t, dt):
    y = np.zeros_like(t)
    m = t < dt
    if m.any():
        x = t[m] / dt[m]
        y[m] = x + x - x * x - 1.0
    m = t > 1.0 - dt
    if m.any():
        x = (t[m] - 1.0) / dt[m]
        y[m] = x * x + x + x + 1.0
    return y


def _phase(f, n, ph0=0.0):
    dt = np.broadcast_to(np.asarray(f, dtype=np.float64) / SR, (n,)).copy()
    ph = (ph0 + np.cumsum(dt) - dt) % 1.0
    return ph, dt


def saw(f, n, ph0=0.0):
    """PolyBLEP saw (f scalar or per-sample)."""
    t, dt = _phase(f, n, ph0)
    return 2.0 * t - 1.0 - _blep(t, dt)


def pulse(f, n, duty=0.5, ph0=0.0):
    """PolyBLEP pulse, DC removed."""
    t, dt = _phase(f, n, ph0)
    y = np.where(t < duty, 1.0, -1.0)
    y += _blep(t, dt)
    y -= _blep((t + 1.0 - duty) % 1.0, dt)
    return y - (2.0 * duty - 1.0)


def sine(f, n, ph0=0.0):
    f = np.broadcast_to(np.asarray(f, dtype=np.float64), (n,))
    return np.sin(TAU * (np.cumsum(f) - f) / SR + ph0)


def additive(f, amp_fn, kmax=None, fmax=15000.0, phases=None):
    """Band-limited additive synthesis. f: per-sample fundamental. amp_fn(k, fk) gives the
    amplitude (scalar or per-sample) of harmonic k; partials fade out before fmax."""
    f = np.asarray(f, dtype=np.float64)
    phi = TAU * (np.cumsum(f) - f) / SR
    fmin = max(float(f.min()), 1.0)
    if kmax is None:
        kmax = int(fmax / fmin)
    out = np.zeros_like(f)
    for k in range(1, kmax + 1):
        fk = k * f
        if fk.min() >= fmax:
            break
        a = amp_fn(k, fk)
        if np.isscalar(a) and a == 0.0:
            continue
        w = a * np.clip((fmax - fk) / (0.2 * fmax), 0.0, 1.0)
        ph = 0.0 if phases is None else phases[(k - 1) % len(phases)]
        act = np.flatnonzero(np.abs(w) > 2e-5)
        if len(act) == 0:
            continue
        i0, i1 = act[0], act[-1] + 1
        out[i0:i1] += w[i0:i1] * np.sin(k * phi[i0:i1] + ph)
    return out


def lp_mag(fk, fc, q=0.707):
    r = fk / fc
    return 1.0 / np.sqrt((1.0 - r * r) ** 2 + (r / q) ** 2)


def voice(f, n, fc, q=0.9, shape='saw', fmax=14000.0, phases=None, poles=2):
    """'Analog' style voice: additive saw/square/tri whose spectrum is shaped by a resonant
    low-pass (cutoff fc may move per sample) -> exact time-varying filter, alias free."""
    f = np.broadcast_to(np.asarray(f, dtype=np.float64), (n,))
    fc = np.broadcast_to(np.asarray(fc, dtype=np.float64), (n,))
    kcap = int(min(fmax, float(fc.max()) * (6.0 if poles == 2 else 3.5)) / max(float(f.min()), 1.0)) + 1

    def amps(k, fk):
        if shape == 'saw':
            a0 = 1.0 / k
        elif shape == 'square':
            if k % 2 == 0:
                return 0.0
            a0 = 1.0 / k
        elif shape == 'tri':
            if k % 2 == 0:
                return 0.0
            a0 = (1.0 if (k // 2) % 2 == 0 else -1.0) / (k * k)
        else:  # 25 % pulse
            a0 = abs(math.sin(math.pi * k * 0.25)) / k
            if a0 < 1e-9:
                return 0.0
        m = lp_mag(fk, fc, q)
        return a0 * (m if poles == 2 else m * m)

    return additive(f, amps, kmax=kcap, fmax=fmax, phases=phases)


# ----------------------------------------------------------------------------------------------
# stereo / placement / loudness
# ----------------------------------------------------------------------------------------------
def pan2(x, pan=0.0):
    """mono -> stereo with constant-power pan (pan may be per sample); stereo -> balance."""
    p = np.clip(np.asarray(pan, dtype=np.float64), -1.0, 1.0)
    th = (p + 1.0) * (np.pi / 4.0)
    gl, gr = np.cos(th) * math.sqrt(2.0), np.sin(th) * math.sqrt(2.0)
    if x.ndim == 1:
        return np.stack([x * gl, x * gr])
    return np.stack([x[0] * gl, x[1] * gr])


def st(x):
    return x if x.ndim == 2 else np.stack([x, x])


def add_at(buf, x, start, gain=1.0):
    """add x (mono or stereo) into buf (same ndim family) at sample index start (clipped)."""
    if buf.ndim == 2 and x.ndim == 1:
        x = np.stack([x, x])
    N = buf.shape[-1]
    n = x.shape[-1]
    s, e, xs, xe = start, start + n, 0, n
    if s < 0:
        xs, s = -s, 0
    if e > N:
        xe -= e - N
        e = N
    if e <= s or xe <= xs:
        return
    buf[..., s:e] += gain * x[..., xs:xe]


_KW = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285,
                 1.0, -1.69065929318241, 0.73248077421585],
                [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621]])


def _kpow(x):
    y = signal.sosfilt(_KW, st(x), axis=-1)
    return np.sum(y * y, axis=0)


def loudness_integrated(x):
    """BS.1770-4 gated integrated loudness (LUFS) of stereo (or mono-as-centred) audio."""
    p = _kpow(x)
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    if len(p) < blk:
        return -0.691 + 10.0 * math.log10(p.mean() + 1e-20)
    c = np.concatenate(([0.0], np.cumsum(p)))
    s = np.arange(0, len(p) - blk + 1, hop)
    ms = (c[s + blk] - c[s]) / blk
    lk = -0.691 + 10.0 * np.log10(ms + 1e-20)
    g = ms[lk > -70.0]
    if len(g) == 0:
        return -100.0
    rel = -0.691 + 10.0 * math.log10(g.mean()) - 10.0
    g2 = ms[(lk > -70.0) & (lk > rel)]
    return -0.691 + 10.0 * math.log10(g2.mean())


def loudness_short_max(x, win=0.2):
    """max K-weighted loudness over a sliding window (for short sound effects)."""
    p = _kpow(x)
    blk = int(win * SR)
    if len(p) <= blk:
        return -0.691 + 10.0 * math.log10(p.sum() / blk + 1e-20)
    c = np.concatenate(([0.0], np.cumsum(p)))
    s = np.arange(0, len(p) - blk + 1, max(1, blk // 8))
    return -0.691 + 10.0 * math.log10(((c[s + blk] - c[s]) / blk).max() + 1e-20)


def squash(x, crest_db=15.0, ratio=3.0, win=0.03):
    """look-ahead peak compressor: peaks more than crest_db above the RMS are pulled down with
    `ratio`. Gain = min-hold + box smoothing of the required gain, so it never overshoots and
    never waveshapes (no distortion, no clicks)."""
    r = rms(x)
    if r <= 0:
        return x
    thr = r * 10.0 ** (crest_db / 20.0)
    a = np.abs(x).max(axis=0) if x.ndim == 2 else np.abs(x)
    W = ns(win) | 1
    env = maximum_filter1d(a, size=W, mode='nearest')
    g = np.where(env > thr, (np.maximum(env, 1e-12) / thr) ** (1.0 / ratio - 1.0), 1.0)
    if g.min() >= 1.0:
        return x
    return x * uniform_filter1d(g, size=W, mode='nearest')


# ----------------------------------------------------------------------------------------------
# instruments: Karplus-Strong, drums, bells, birds
# ----------------------------------------------------------------------------------------------
_KS_CACHE = {}


def ks_pluck(f0, dur, t60=1.2, bright=0.4, pick=0.2, soft=0.4, seed=0):
    """Karplus-Strong string. Loop filter = (1-S, S) damping (S=bright, 0.5 darkest) convolved with
    a linear fractional delay for exact tuning. Computed one period-block at a time (vectorised)."""
    key = (round(f0, 3), round(dur, 3), t60, bright, pick, soft, seed)
    y = _KS_CACHE.get(key)
    if y is not None:
        return y
    n = ns(dur)
    S = float(np.clip(bright, 0.05, 0.5))
    P = SR / f0
    N = int(np.floor(P - S))
    fr = P - S - N
    c0, c1, c2 = (1 - S) * (1 - fr), (1 - S) * fr + S * (1 - fr), S * fr
    g = 0.001 ** (1.0 / (t60 * f0))
    rng = np.random.default_rng(seed * 7919 + int(f0 * 10))
    exc = rng.uniform(-1.0, 1.0, N)
    if soft > 0:
        exc = signal.lfilter([1.0 - soft], [1.0, -soft], exc)
    d = max(1, int(pick * N))
    ex2 = exc.copy()
    ex2[d:] -= exc[:-d]
    ex2 -= ex2.mean()
    ex2 *= np.hanning(N + 2)[1:-1] ** 0.25
    H = N + 2
    nt = n + N
    Y = np.zeros(nt + H)
    X = np.zeros(nt)
    X[:N] = ex2
    for s in range(0, nt, N):
        e = min(s + N, nt)
        a, b = s + H, e + H
        Y[a:b] = X[s:e] + g * (c0 * Y[a - N:b - N] + c1 * Y[a - N - 1:b - N - 1] + c2 * Y[a - N - 2:b - N - 2])
    y = fade(Y[H + N:], 0.0005, 0.03)
    y /= (np.abs(y).max() + 1e-9)
    _KS_CACHE[key] = y
    return y


def kick(rng, f_hi=160.0, f_lo=50.0, tau_p=0.03, tau_a=0.2, dur=0.45, click=0.35, drive=1.8):
    n = ns(dur)
    t = tvec(n)
    f = f_lo + (f_hi - f_lo) * np.exp(-t / tau_p)
    body = sine(f, n) * np.exp(-t / tau_a)
    cl = hp(rng.standard_normal(n) * np.exp(-t / 0.003), 1200.0) * click
    x = np.tanh(drive * (body + cl)) / math.tanh(drive)
    return fade(x, 0.0005, 0.03)


def clap(rng, dur=0.32):
    n = ns(dur)
    t = tvec(n)
    e = np.zeros(n)
    for i, d0 in enumerate((0.0, 0.009, 0.018, 0.027)):
        e += (0.75 if i < 3 else 1.0) * burst(t, d0, 0.006)
    e += 0.55 * burst(t, 0.027, 0.085)
    x = bp(rng.standard_normal(n), 850.0, 5200.0, 2) * e
    x = peq(x, 1300.0, 1.2, 4.0)
    return fade(x / (np.abs(x).max() + 1e-9), 0.0003, 0.03)


def hat(rng, open_=False):
    dur = 0.4 if open_ else 0.09
    n = ns(dur)
    t = tvec(n)
    m = np.zeros(n)
    for f in (3270.0, 4410.0, 5130.0, 6050.0, 7380.0, 8320.0):
        m += pulse(f * (1 + rng.uniform(-0.01, 0.01)), n)
    x = hp(0.4 * m + rng.standard_normal(n), 6500.0, 2)
    x = lp(x, 13000.0) * burst(t, 0.0, 0.13 if open_ else 0.018, 0.0004)
    return fade(x / (np.abs(x).max() + 1e-9), 0.0002, 0.02)


def tom(f0, rng, dur=0.5):
    n = ns(dur)
    t = tvec(n)
    f = f0 * (1 + 0.5 * np.exp(-t / 0.025))
    ph = TAU * (np.cumsum(f) - f) / SR
    x = np.sin(ph) * np.exp(-t / 0.16) + 0.25 * np.sin(2 * ph + 0.3) * np.exp(-t / 0.06)
    x += lp(rng.standard_normal(n), 3000.0) * np.exp(-t / 0.008) * 0.4
    x = np.tanh(1.5 * x)
    return fade(x / (np.abs(x).max() + 1e-9), 0.0005, 0.03)


def snare(rng, dur=0.3, tone=190.0):
    n = ns(dur)
    t = tvec(n)
    body = sine(tone * (1 + 0.3 * np.exp(-t / 0.01)), n) * np.exp(-t / 0.05)
    nz = bp(rng.standard_normal(n), 1500.0, 9000.0) * burst(t, 0.0, 0.07)
    x = 0.6 * body + 1.2 * nz
    return fade(x / (np.abs(x).max() + 1e-9), 0.0005, 0.03)


def shaker(rng, dur=0.1):
    n = ns(dur)
    t = tvec(n)
    e = sstep(t / 0.012) * np.exp(-np.maximum(t - 0.012, 0) / 0.022)
    x = bp(rng.standard_normal(n), 4500.0, 11000.0, 2) * e
    return fade(x / (np.abs(x).max() + 1e-9), 0.001, 0.02)


def woodblock(f=1100.0, dur=0.12):
    n = ns(dur)
    t = tvec(n)
    x = np.sin(TAU * f * t) * np.exp(-t / 0.03) + 0.4 * np.sin(TAU * 2.71 * f * t) * np.exp(-t / 0.012)
    return fade(x, 0.0005, 0.02)


def snap(rng, dur=0.12):
    n = ns(dur)
    t = tvec(n)
    x = bp(rng.standard_normal(n), 1800.0, 6000.0) * burst(t, 0.0, 0.011, 0.0003)
    x += 0.6 * reson(rng.standard_normal(n) * burst(t, 0.0, 0.004), 2800.0, 3.0)
    return fade(x / (np.abs(x).max() + 1e-9), 0.0002, 0.02)


def bell(f0, dur=1.2, bright=1.0):
    """toy-piano / celesta like mallet tone"""
    n = ns(dur)
    t = tvec(n)
    x = np.zeros(n)
    for r, a, tau in ((1.0, 1.0, 0.55), (2.0, 0.18, 0.22), (4.07, 0.10 * bright, 0.07), (6.9, 0.04 * bright, 0.04)):
        if f0 * r < 16000:
            x += a * np.sin(TAU * f0 * r * t) * np.exp(-t / tau)
    x += 0.12 * lp(np.random.default_rng(int(f0)).standard_normal(n), 4000.0) * np.exp(-t / 0.002)
    return fade(x / (np.abs(x).max() + 1e-9), 0.0005, 0.05)


def timpani(f0, rng, dur=1.4):
    n = ns(dur)
    t = tvec(n)
    f = f0 * (1 + 0.1 * np.exp(-t / 0.05))
    ph = TAU * (np.cumsum(f) - f) / SR
    x = (np.sin(ph) * np.exp(-t / 0.6) + 0.5 * np.sin(1.504 * ph) * np.exp(-t / 0.35)
         + 0.28 * np.sin(1.742 * ph) * np.exp(-t / 0.25) + 0.22 * np.sin(2.0 * ph) * np.exp(-t / 0.3))
    x += 0.5 * lp(rng.standard_normal(n), 1500.0) * burst(t, 0.0, 0.012)
    x = np.tanh(1.6 * x)
    return fade(x / (np.abs(x).max() + 1e-9), 0.0008, 0.1)


def bird_call(rng, kind):
    """synthetic 'exotic' bird calls (mono, peak 1)."""
    if kind == 0:                                   # trill "drrrrip"
        d = rng.uniform(0.45, 0.85)
        n = ns(d)
        t = tvec(n)
        tr = rng.uniform(16, 26)
        f = rng.uniform(2300, 3400) * (1 - 0.25 * t / d) * (1 + 0.07 * np.sin(TAU * tr * t))
        x = sine(f, n) * (0.5 + 0.5 * np.sin(TAU * tr * t - 1.2)) * env_ahr(n, 0.04, d - 0.15, 0.1)
    elif kind == 1:                                 # rising "whoo-ip" x2..3
        reps = int(rng.integers(2, 4))
        seg, gap = 0.24, rng.uniform(0.08, 0.16)
        flo = rng.uniform(750, 1000)
        fhi = flo * rng.uniform(1.7, 2.1)
        x = np.zeros(ns(reps * (seg + gap)))
        m = ns(seg)
        u = tvec(m) / seg
        f = flo * (fhi / flo) ** sstep(u / 0.75) * (1 - 0.15 * np.clip((u - 0.75) / 0.25, 0, 1))
        y = (sine(f, m) + 0.25 * sine(2 * f, m)) * np.sin(np.pi * u) ** 0.7
        for r in range(reps):
            add_at(x, y * (1 - 0.15 * r), ns(r * (seg + gap)))
    elif kind == 2:                                 # parrot-ish squawk
        d = rng.uniform(0.18, 0.3)
        n = ns(d)
        t = tvec(n)
        f = rng.uniform(550, 800) * (1 + 0.35 * np.exp(-t / 0.05)) * (1 - 0.1 * t / d)
        f = f * (1 + 0.02 * ctrl_noise(n, 30.0, rng, csr=400.0))
        x = voice(f, n, 2400.0, q=3.0, shape='saw', fmax=9000.0)
        x = bp(x * (1 + 0.5 * np.sin(TAU * 55 * t)) * env_ahr(n, 0.012, d - 0.07, 0.05), 700.0, 5000.0)
    elif kind == 3:                                 # distant two-note "hoo-hoo"
        f1 = rng.uniform(560, 700)
        x = np.zeros(ns(0.75))
        for t0, f, d in ((0.0, f1, 0.22), (0.32, f1 * 0.84, 0.32)):
            m = ns(d)
            y = (sine(f, m) + 0.2 * sine(2 * f, m)) * env_ahr(m, 0.04, d - 0.12, 0.08)
            add_at(x, y, ns(t0))
    else:                                           # quick "tsip-tsip-tsip"
        k = int(rng.integers(3, 7))
        x = np.zeros(ns(k * 0.085 + 0.05))
        m = ns(0.05)
        u = tvec(m) / 0.05
        f0 = rng.uniform(5000, 6500)
        y = sine(f0 * (0.6 ** u), m) * np.sin(np.pi * u) ** 1.5
        for r in range(k):
            add_at(x, y * (0.7 + 0.3 * rng.random()), ns(r * 0.085))
    x = fade(x, 0.002, 0.01)
    return x / (np.abs(x).max() + 1e-9)


def bumps(n, times, rise, fall, amps=None):
    """envelope of asymmetric bumps: raised-cosine rise (rise s) then exponential decay (tau=fall)."""
    env = np.zeros(n)
    for i, t0 in enumerate(times):
        r = float(rise[i] if np.ndim(rise) else rise)
        f = float(fall[i] if np.ndim(fall) else fall)
        a = 1.0 if amps is None else float(amps[i])
        s = int(round(t0 * SR))
        m = ns(r + 6 * f)
        lt = tvec(m)
        seg = np.where(lt < r, 0.5 - 0.5 * np.cos(np.pi * lt / r), np.exp(-(lt - r) / f))
        add_at(env, a * seg, s)
    return env


def swell_cycles(n, rng, period=(8.0, 14.0), duty=(0.55, 0.85)):
    """slow on/off swells (cicada choruses), 0..1"""
    env = np.zeros(n)
    dur = n / SR
    tt = -rng.uniform(0, period[1])
    while tt < dur:
        P = rng.uniform(*period)
        on = P * rng.uniform(*duty)
        r = min(2.0, on * 0.3)
        m = ns(on)
        add_at(env, env_ahr(m, r, max(on - 2 * r, 0.01), r) * rng.uniform(0.8, 1.0), int(tt * SR))
        tt += P
    return np.clip(env, 0.0, 1.0)


def drop_kernel(rng, f, tau=0.0015, dur=0.012):
    m = ns(dur)
    t = tvec(m)
    k = reson(rng.standard_normal(m) * np.exp(-t / tau), f, 2.5)
    k = fade(k, 0.0002, 0.002)
    return k / (np.abs(k).max() + 1e-9)


def impulses(n, rate, rng, kernels, amp_pow=1.6):
    """Poisson impulses (rate events/s, scalar or per-sample) convolved with random kernels."""
    rate = np.broadcast_to(np.asarray(rate, dtype=np.float64), (n,))
    rmax = float(rate.max())
    out = np.zeros(n)
    if rmax <= 0:
        return out
    k = rng.poisson(rmax * n / SR)
    pos = rng.integers(0, n, k)
    pos = pos[rng.random(k) < rate[pos] / rmax]
    amp = rng.random(len(pos)) ** amp_pow * rng.choice([-1.0, 1.0], len(pos))
    which = rng.integers(0, len(kernels), len(pos))
    for j, ker in enumerate(kernels):
        imp = np.zeros(n)
        sel = which == j
        np.add.at(imp, pos[sel], amp[sel])
        out += signal.oaconvolve(imp, ker)[:n]
    return out


# ----------------------------------------------------------------------------------------------
# BEDS -- ambiences.  Signature: fn(n, it, rng) -> (2, n); it = per-sample intensity 0..1
# ----------------------------------------------------------------------------------------------
def bed_sea_calm(n, it, rng):
    t = tvec(n)
    ph = rng.uniform(0, TAU)
    cn = ctrl_noise(n, 0.1, rng)
    sw = np.stack([0.65 * (0.5 + 0.5 * np.sin(TAU * t / 7.7 + ph + 0.7 * c)) + 0.35 * (0.5 + 0.5 * np.tanh(cn))
                   for c in range(2)])
    body = lp(brown(rng, n, 2), 380.0, 2) * (0.3 + 0.7 * sw ** 1.6)
    wash = bp(pink(rng, n, 2), 450.0, 3200.0, 2) * (0.06 + 0.94 * sw ** 4) * (0.6 + 0.4 * it)
    wv = 0.5 + 0.5 * np.tanh(ctrl_noise(n, 0.07, rng))
    wind = bp(pink(rng, n, 2), 300.0, 1300.0, 2) * (0.2 + 0.3 * wv)
    lap = impulses(n, 3.0 * (0.4 + sw.mean(axis=0)), rng, [drop_kernel(rng, 700.0, 0.02, 0.12)], 1.0)
    out = unit(body) + 0.55 * unit(wash) + 0.3 * unit(wind) + 0.12 * pan2(unit(lp(lap, 2500.0)), 0.2)
    return hp(out, 30.0)


def bed_wind(n, it, rng):
    t = tvec(n)
    g = 0.5 + 0.5 * np.tanh(0.9 * ctrl_noise(n, 0.22, rng) + 0.45 * ctrl_noise(n, 0.7, rng) + 0.6 * (it - 0.5))
    G = np.stack([g, np.interp(t - 0.4, t, g)])          # gusts sweep left -> right
    depth = 0.45 + 0.5 * it
    amp = (1.0 - depth) + depth * G
    fc = 300.0 * (1.0 + 3.0 * G * (0.55 + 0.45 * it))      # moving resonance 300..1500 Hz
    howl = sweep_bp(pink(rng, n, 2), fc, q=5.0, nb=9)
    whistle = sweep_bp(white(rng, n, 2), fc * 2.3, q=18.0, nb=9) * G ** 2
    body = lp(pink(rng, n, 2), 700.0, 2)
    air = hp(white(rng, n, 2), 2500.0) * G ** 3 * (0.3 + 0.7 * it)
    out = amp * (0.8 * unit(body) + 1.1 * unit(howl)) + 0.35 * unit(whistle) + 0.18 * unit(air)
    return hp(out, 35.0)


def bed_rain(n, it, rng):
    sheets = 0.75 + 0.25 * np.tanh(1.2 * ctrl_noise(n, 0.15, rng))
    dens = (0.45 + 0.55 * it) * sheets
    hiss = lp(hp(pink(rng, n, 2), 700.0, 2), 10000.0, 1) * dens
    kers = [drop_kernel(rng, f) for f in (1800.0, 2800.0, 4200.0, 6500.0)]
    pat = hp(np.stack([impulses(n, 700.0 * dens, rng, kers) for _ in range(2)]), 1000.0)
    bk = [drop_kernel(rng, 900.0, 0.004, 0.03), drop_kernel(rng, 1300.0, 0.003, 0.03)]
    big = np.stack([impulses(n, 22.0 * dens, rng, bk, 1.0) for _ in range(2)])
    rumble = lp(brown(rng, n, 2), 450.0, 2) * (0.5 + 0.5 * dens)
    out = unit(hiss) + 0.8 * unit(pat) + 0.3 * unit(big) + 0.45 * unit(rumble)
    return hp(out, 30.0)


def _wave_times(dur, rng, lo, hi, first=(0.2, 1.5)):
    times, tt = [], rng.uniform(*first)
    while tt < dur + 2.0:
        times.append(tt)
        tt += rng.uniform(lo, hi)
    return np.array(times)


def bed_ocean_rough(n, it, rng):
    dur = n / SR
    times = _wave_times(dur, rng, 3.6, 5.8, (-2.0, 0.0))
    k = len(times)
    rise, fall, amps = rng.uniform(1.4, 2.3, k), rng.uniform(0.9, 1.5, k), rng.uniform(0.6, 1.0, k)
    pans = rng.uniform(-0.6, 0.6, k)
    E = np.stack([bumps(n, times, rise, fall, amps * (1 - 0.5 * pans)),
                  bumps(n, times, rise, fall, amps * (1 + 0.5 * pans))])
    E = np.clip(E / (E.max() + 1e-9), 0, 1)
    roar = lp(brown(rng, n, 2), 550.0, 2) * (0.35 + 0.65 * E)
    crash = bp(pink(rng, n, 2), 600.0, 6500.0, 2) * E ** 2.5 * (0.6 + 0.4 * it)
    deep = lp(brown(rng, n, 2), 140.0, 2) * (0.6 + 0.4 * E)
    spray = hp(white(rng, n, 2), 3500.0) * E ** 5 * (0.3 + 0.7 * it)
    out = unit(roar) + 0.9 * unit(crash) + 0.6 * unit(deep) + 0.25 * unit(spray)
    return hp(out, 28.0)


def bed_beach_waves(n, it, rng):
    dur = n / SR
    times = _wave_times(dur, rng, 5.0, 7.0)
    k = len(times)
    app = rng.uniform(1.0, 1.6, k)
    idx = np.clip((times * SR).astype(int), 0, n - 1)
    size = rng.uniform(0.7, 1.0, k) * (0.6 + 0.4 * it[idx])
    pans = rng.uniform(-0.35, 0.35, k)
    sw, wa = [], []
    for sg in (-1.0, 1.0):
        g = size * (1 + sg * 0.6 * pans)
        sw.append(bumps(n, times, app, 0.45, g))
        wa.append(bumps(n, times + app - 0.1, 0.25, 1.4, g))
    sw, wa = np.stack(sw), np.stack(wa)
    nz = pink(rng, n, 2)
    lo_, mid = lp(nz, 350.0), lp(nz, 1600.0)
    w = np.clip(sw, 0, 1)
    approach = (lo_ + (mid - lo_) * w) * sw
    wash = bp(pink(rng, n, 2), 700.0, 8000.0) * wa
    fz = [drop_kernel(rng, f, 0.001, 0.006) for f in (3000.0, 4500.0, 6000.0)]
    fizz = hp(np.stack([impulses(n, 900.0 * np.clip(wa[c], 0, 1.5), rng, fz) for c in range(2)]), 2500.0)
    bg = 0.25 * unit(lp(brown(rng, n, 2), 220.0)) + 0.08 * unit(hp(pink(rng, n, 2), 1500.0))
    out = 0.9 * unit(approach) + unit(wash) + 0.35 * unit(fizz) + bg
    return hp(out, 30.0)


def bed_jungle(n, it, rng):
    t = tvec(n)
    dur = n / SR
    out = np.zeros((2, n))
    for fc, bw, pr, pan, per in ((4600.0, 900.0, 92.0, -0.45, (9, 14)), (6200.0, 1100.0, 141.0, 0.5, (11, 17))):
        car = bp(white(rng, n), fc - bw / 2, fc + bw / 2, 2)
        am = (0.5 + 0.5 * np.sin(TAU * pr * t + rng.uniform(0, TAU))) ** 3
        v = car * (0.25 + 0.75 * am) * swell_cycles(n, rng, per)
        out += pan2(0.3 * unit(v) * (0.6 + 0.4 * it), pan)
    # katydid pulses: 3 pulses per chirp, every ~0.8 s
    kat = np.zeros(n)
    pm = ns(0.016)
    pk = np.sin(TAU * 3300.0 * tvec(pm)) * np.sin(np.pi * np.arange(pm) / pm) ** 2
    tt = rng.uniform(0, 0.8)
    while tt < dur:
        for j in range(3):
            add_at(kat, pk * (0.8 + 0.2 * rng.random()), ns(tt + j * 0.03))
        tt += rng.uniform(0.7, 0.95)
    out += pan2(0.12 * unit(kat), -0.7)
    # sparse exotic birds
    tt = rng.uniform(0.3, 1.5)
    while tt < dur - 0.3:
        call = lp(bird_call(rng, int(rng.integers(0, 5))), rng.uniform(5000, 9000))
        add_at(out, pan2(call * rng.uniform(0.35, 0.9), rng.uniform(-0.85, 0.85)), ns(tt))
        tt += rng.uniform(1.6, 4.5) / (0.6 + 0.4 * it[min(ns(tt), n - 1)])
    leaves = bp(pink(rng, n, 2), 700.0, 3000.0) * (0.5 + 0.5 * np.tanh(ctrl_noise(n, 0.2, rng)))
    out += 0.25 * unit(lp(brown(rng, n, 2), 300.0)) + 0.06 * unit(leaves)
    return hp(out, 30.0)


# ----------------------------------------------------------------------------------------------
# BEDS -- music / drones (event sequenced from the bed start: musical time is continuous)
# ----------------------------------------------------------------------------------------------
def _since_last(n, positions, tau, depth):
    """sidechain style gain: dips by `depth` at each position and recovers with time const tau."""
    pos = np.array([p for p in positions if 0 <= p < n], dtype=np.int64)
    if len(pos) == 0:
        return np.ones(n)
    last = np.full(n, -10 ** 9, dtype=np.int64)
    last[pos] = pos
    last = np.maximum.accumulate(last)
    g = 1.0 - depth * np.exp(-(np.arange(n) - last) / (tau * SR))
    return uniform_filter1d(g, size=ns(0.004), mode='nearest')


def funk_bass_note(f0, length):
    rel = 0.04
    n = ns(length + rel)
    t = tvec(n)
    fc = 420.0 + 1800.0 * np.exp(-t / 0.07)
    x = voice(f0, n, fc, q=1.8, shape='saw', fmax=8000.0)
    x += 0.35 * voice(f0 * 1.004, n, fc, q=1.8, shape='square', fmax=8000.0)
    x += 0.9 * np.sin(TAU * f0 * t)
    x = np.tanh(1.4 * x)
    return fade(x, 0.002, rel)


def funk_stab(notes, length):
    n = ns(length + 0.1)
    t = tvec(n)
    fc = 900.0 + 4200.0 * np.exp(-t / 0.05)
    out = np.zeros((2, n))
    for j, m in enumerate(notes):
        f = mtof(m)
        for c, dc in enumerate((-8.0, 8.0)):
            out[c] += voice(f * 2 ** (dc / 1200.0), n, fc, q=1.1, shape='saw', fmax=10000.0, phases=[0.3 * j + c])
    out *= env_perc(n, 0.002, 0.11, hold=length * 0.5)
    return fade(out / (np.abs(out).max() + 1e-9), 0.001, 0.05)


def apito(dur=0.11):
    """samba whistle (pea trill)"""
    n = ns(dur)
    t = tvec(n)
    f = 2900.0 * (1 + 0.012 * np.sin(TAU * 38.0 * t))
    x = sine(f, n) + 0.1 * sine(2 * f, n)
    x *= 1 + 0.35 * np.sin(TAU * 38.0 * t)
    return fade(x * env_ahr(n, 0.008, dur - 0.04, 0.03), 0.001, 0.01)


def bed_party_funk(n, it, rng):
    bpm = 130.0
    stp = 60.0 / bpm / 4.0
    dur = n / SR
    drums = np.zeros((2, n))
    K = kick(rng, f_hi=170.0, f_lo=52.0, tau_p=0.028, tau_a=0.19)
    CL = [clap(rng) for _ in range(2)]
    HC = [hat(rng) for _ in range(3)]
    HO = hat(rng, True)
    TL, TH = tom(160.0, rng), tom(240.0, rng)
    SN = snare(rng)
    AP = apito()
    kpos = []
    for i in range(int(dur / stp) + 1):
        pos = int(round(i * stp * SR))
        if pos >= n:
            break
        bar, s = divmod(i, 16)
        b4, b8 = bar % 4, bar % 8
        iv = it[pos]
        if s in (0, 3, 6, 10) or (s == 13 and b4 in (1, 3)):
            add_at(drums, K * (1.0 if s == 0 else 0.85), pos)
            kpos.append(pos)
        if s in (4, 12):
            add_at(drums, CL[bar % 2] * 0.75, pos)
        fill = b8 == 7 and s >= 8
        if fill:
            add_at(drums, pan2(SN * (0.3 + 0.06 * (s - 8)), 0.1), pos)
        if s in (2, 7, 11) and not fill:
            add_at(drums, pan2(TH * 0.5, 0.35), pos)
        if s in (8, 14) or (b4 == 3 and s == 15):
            add_at(drums, pan2(TL * 0.6, -0.3), pos)
        if s % 2 == 0:
            add_at(drums, pan2(HC[i % 3] * (0.5 if s % 4 == 2 else 0.32), 0.25), pos)
        elif iv > 0.5:
            add_at(drums, pan2(HC[i % 3] * 0.16 * iv, 0.3), pos)
        if b4 == 3 and s == 14:
            add_at(drums, pan2(HO * 0.3, 0.25), pos)
        if b8 == 7 and s in (12, 14):
            add_at(drums, pan2(AP * 0.3, -0.2), pos)
    duck = _since_last(n, kpos, 0.07, 0.45)
    # fat synth bass riff (2 bars): (step, length in steps, midi)
    BASS = ((0, 2, 33), (3, 2, 33), (6, 3, 36), (10, 2, 33), (13, 1, 31), (14, 2, 31),
            (16, 2, 33), (19, 2, 33), (22, 2, 40), (24, 2, 38), (26, 2, 36), (28, 2, 33), (30, 2, 31))
    bass = np.zeros(n)
    cache = {}
    for c in range(int(dur / (32 * stp)) + 1):
        for s, L, m in BASS:
            pos = int(round((c * 32 + s) * stp * SR))
            if pos < n:
                if (m, L) not in cache:
                    cache[(m, L)] = funk_bass_note(mtof(m), L * stp - 0.01)
                add_at(bass, cache[(m, L)], pos)
    # stab hook
    CH = {'Am': (57, 60, 64, 69), 'G': (55, 59, 62, 67), 'F': (53, 57, 60, 65)}
    HOOK = {1: ((0, 'Am', 0.16), (3, 'Am', 0.16), (6, 'G', 0.24)),
            3: ((0, 'Am', 0.16), (3, 'Am', 0.16), (6, 'G', 0.2), (10, 'F', 0.12), (11, 'G', 0.12), (13, 'Am', 0.4))}
    stabs = np.zeros((2, n))
    for bar in range(int(dur / (16 * stp)) + 1):
        for s, ch, L in HOOK.get(bar % 4, ()):
            pos = int(round((bar * 16 + s) * stp * SR))
            if pos < n:
                key = ('stab', ch, L)
                if key not in cache:
                    cache[key] = funk_stab(CH[ch], L)
                add_at(stabs, cache[key], pos)
    bright = 0.75 + 0.25 * it
    out = drums / (np.abs(drums).max() + 1e-9) + 0.75 * unit(bass) * 0.35 * duck + 0.3 * unit(stabs) * duck * bright
    out = np.tanh(1.3 * out) / 1.3
    return hp(out, 30.0)


def bed_storm_tension(n, it, rng):
    e8 = 60.0 / 90.0 / 2.0
    dur = n / SR
    seg = 16 * e8
    CHORDS = ((38, 45, 50, 53, 57, 62), (38, 46, 51, 55, 58, 63))   # Dm | Eb/D  (dread)
    pad = np.zeros((2, n))
    k, s = 0, 0.0
    while s < dur:
        a = ns(s) if s > 0 else 0
        m = min(ns(seg + 1.2), n - a)
        tt = tvec(m)
        env = sstep(tt / 0.9) * (1.0 - sstep((tt - seg) / 1.2))
        for j, mi in enumerate(CHORDS[k % 2]):
            f = mtof(mi)
            vib = 1 + 0.003 * np.sin(TAU * (4.8 + 0.3 * j) * tt + j)
            for c in range(2):
                det = 1 + (0.004 if c else -0.004) * (1 + 0.3 * j)
                pad[c, a:a + m] += saw(f * det * vib, m, rng.uniform()) * env * (0.7 if mi < 45 else 1.0)
        s += seg
        k += 1
    w = it ** 1.5
    pad = lp(pad, 500.0, 2) * (1 - w) + lp(pad, 2800.0, 2) * w
    # pulsing timpani ostinato (3+3+2), denser with intensity
    perc = np.zeros((2, n))
    TD, TA = timpani(73.42, rng), timpani(55.0, rng)
    for i in range(int(dur / e8) + 1):
        pos = int(round(i * e8 * SR))
        if pos >= n:
            break
        b, sp = divmod(i, 8)
        iv = it[pos]
        hits = {0: (TD, 1.0), 3: (TA, 0.75), 6: (TD, 0.85)}
        if iv > 0.62:
            hits[7] = (TA, 0.55)
        if iv > 0.8:
            hits[2], hits[5] = (TD, 0.4), (TA, 0.45)
        if sp in hits:
            x, v = hits[sp]
            add_at(perc, pan2(x * v * (0.55 + 0.45 * iv), -0.1), pos)
        if sp == 0 and b % 4 == 0 and iv > 0.5:
            m = ns(1.8)
            tb = tvec(m)
            boom = np.tanh(2.0 * sine(45.0 * (1 + 0.6 * np.exp(-tb / 0.08)), m) * np.exp(-tb / 0.6))
            add_at(perc, fade(boom, 0.002, 0.2) * 0.6 * iv, pos)
    # tremolo strings once intensity is high
    t = tvec(n)
    tw = np.clip((it - 0.7) / 0.3, 0, 1)
    trem = np.zeros((2, n))
    if tw.max() > 0:
        for j, mi in enumerate((62, 65, 69)):
            for c in range(2):
                trem[c] += saw(mtof(mi) * (1 + (0.003 if c else -0.003)), n, rng.uniform())
        trem = bp(trem, 400.0, 4000.0) * (0.55 + 0.45 * np.sin(TAU * 11.0 * t)) * tw
    out = 0.55 * unit(pad) + 0.85 * perc / (np.abs(perc).max() + 1e-9) + 0.2 * (trem / (rms(trem) + 1e-9) if tw.max() > 0 else 0)
    return hp(out, 28.0)


def bed_mystery_drone(n, it, rng):
    t = tvec(n)
    f0 = 55.0
    dr = 1.0 + 0.0015 * ctrl_noise(n, 0.05, rng)
    a, b = saw(f0 * dr, n, 0.0), saw(f0 * 1.0068 * dr, n, 0.37)          # slow beating
    c = saw(f0 * 2 * 0.9962 * dr, n, 0.71)
    tri = saw(f0 * math.sqrt(2.0) * 1.002 * dr, n, 0.2)                    # tritone colour
    full = np.clip((it - 0.3) / 0.7, 0, 1)
    low = np.stack([a + 0.6 * c * full + 0.35 * full * tri, b + 0.6 * c * full + 0.35 * full * tri])
    w = 0.15 + 0.85 * it
    drone = lp(low, 260.0, 2) * (1 - w) + lp(low, 1500.0, 2) * w
    drone *= 0.8 + 0.2 * np.sin(TAU * t / 9.0 + rng.uniform(0, TAU))
    sh = np.zeros((2, n))
    for j, fr in enumerate((1760.0, 2217.5, 2489.0, 3322.4)):
        amj = 0.5 + 0.5 * np.tanh(1.5 * ctrl_noise(n, 0.15, rng))
        y = sine(fr * (1 + 0.002 * np.sin(TAU * 0.2 * t + j)), n, rng.uniform(0, TAU))
        sh += pan2(y * amj, (-0.7, 0.7, -0.3, 0.4)[j])
    air = bp(pink(rng, n, 2), 3000.0, 7000.0) * (0.5 + 0.5 * np.tanh(ctrl_noise(n, 0.1, rng)))
    shimmer = (0.25 * unit(sh) + 0.1 * unit(air)) * (0.25 + 0.75 * it)
    sub = np.sin(TAU * f0 * t) * (0.7 + 0.3 * np.sin(TAU * t / 13.0))
    out = unit(drone) + 0.6 * shimmer + 0.3 * sub
    return hp(out, 25.0)


UKE = {'C': (67, 60, 64, 72), 'Em': (67, 64, 67, 71), 'Am': (69, 60, 64, 69), 'F': (69, 60, 65, 69),
       'G': (67, 62, 67, 71), 'D': (69, 62, 66, 69), 'A': (69, 61, 64, 69), 'Bm': (71, 62, 66, 71)}
ROOTS = {'C': 36, 'Em': 40, 'Am': 45, 'F': 41, 'G': 43, 'D': 38, 'A': 45, 'Bm': 47}


def _uke_body(x):
    return lp(peq(peq(x, 420.0, 1.4, 3.0), 1500.0, 1.0, 2.0), 7500.0)


def _place_note(buf, x, pos, length, gain, pan):
    L = min(len(x), ns(length))
    add_at(buf, pan2(fade(x[:L], 0.0005, min(0.03, length * 0.3)) * gain, pan), pos)


def _strum(buf, chord, pos, down, vel, rng, length, bright=0.32):
    notes = UKE[chord]
    order = (0, 1, 2, 3) if down else (3, 2, 1)
    gap = 0.011 if down else 0.008
    for j, si in enumerate(order):
        x = ks_pluck(mtof(notes[si]), 1.6, t60=1.1, bright=bright, pick=0.18, soft=0.35, seed=int(rng.integers(0, 3)))
        v = vel * (1.0 if down else 0.8) * (0.85 + 0.3 * rng.random())
        p = pos + ns(j * gap)
        _place_note(buf, x, p, length + 0.02 - j * gap, v, -0.3 + 0.2 * si)


def _bass_pluck(m, length):
    f = mtof(m)
    x = ks_pluck(f, 2.0, t60=1.6, bright=0.48, pick=0.3, soft=0.75, seed=1)
    t = tvec(len(x))
    x = x + 0.5 * np.sin(TAU * f * t) * np.exp(-t / 0.4)
    L = ns(length)
    return fade(x[:L], 0.002, min(0.05, length * 0.3))


ISL_CH = ('C', 'Em', 'Am', 'F', 'C', 'Am', 'F', 'G')
ISL_MEL = ((0, 1, 1, 76), (0, 2, 1, 79), (0, 3, 1, 76), (0, 4, 2, 72), (0, 7, 1, 74),
           (1, 0, 3, 76), (1, 3, 1, 74), (1, 4, 2, 71), (1, 6, 2, 67),
           (2, 0, 1, 69), (2, 1, 1, 72), (2, 2, 2, 76), (2, 4, 1, 74), (2, 5, 1, 72), (2, 6, 2, 69),
           (3, 0, 4, 72), (3, 4, 1, 69), (3, 5, 1, 72), (3, 6, 2, 74),
           (4, 1, 1, 76), (4, 2, 1, 79), (4, 3, 2, 81), (4, 5, 1, 79), (4, 6, 2, 76),
           (5, 0, 2, 81), (5, 2, 1, 79), (5, 3, 1, 76), (5, 4, 3, 72),
           (6, 0, 1, 69), (6, 1, 1, 72), (6, 2, 2, 77), (6, 4, 1, 76), (6, 5, 1, 72), (6, 6, 2, 74),
           (7, 0, 2, 71), (7, 2, 1, 74), (7, 4, 2, 67))


def bed_island_ukulele(n, it, rng):
    e8 = 60.0 / 100.0 / 2.0
    bar = 8 * e8
    dur = n / SR
    uke = np.zeros((2, n))
    mel = np.zeros((2, n))
    bass = np.zeros((2, n))
    perc = np.zeros((2, n))
    STRUM = ((0, True, 1.0), (2, True, 0.8), (3, False, 0.55), (5, False, 0.6), (6, True, 0.75), (7, False, 0.5))
    SH = [shaker(rng) for _ in range(2)]
    nb = int(dur / bar) + 1
    for b in range(nb):
        ch = ISL_CH[b % 8]
        b0 = b * bar
        iv = it[min(ns(b0), n - 1)]
        for k, (p, down, v) in enumerate(STRUM):
            if iv < 0.4 and p not in (0, 2, 6):
                continue
            nxt = STRUM[k + 1][0] if k + 1 < len(STRUM) else 8
            _strum(uke, ch, ns(b0 + p * e8), down, v, rng, (nxt - p) * e8 + 0.04)
        r = ROOTS[ch]
        fifth = r + 7 if r < 41 else r - 5
        for p, L, m, v in ((0, 3, r, 1.0), (3, 1, r, 0.5), (4, 2, fifth, 0.8), (6, 2, r, 0.7)):
            add_at(bass, pan2(_bass_pluck(m, L * e8 + 0.03) * v, 0.0), ns(b0 + p * e8))
        for p in range(8):
            add_at(perc, pan2(SH[p % 2] * (0.5 if p % 2 else 0.3), 0.45), ns(b0 + p * e8))
    for (b, p, L, m) in ISL_MEL:
        for rep in range(nb // 8 + 1):
            t0 = (rep * 8 + b) * bar + p * e8
            if t0 < dur:
                x = ks_pluck(mtof(m), 1.6, t60=1.4, bright=0.18, pick=0.13, soft=0.15, seed=rep % 2)
                _place_note(mel, x, ns(t0), L * e8 + 0.12, 0.9, 0.15)
    out = 0.75 * unit(_uke_body(uke)) + 0.75 * unit(mel) + 0.55 * unit(bass) + 0.06 * unit(perc)
    return hp(out, 35.0)


OUT_CH = ('D', 'G', 'A', 'D', 'D', 'Bm', 'G', 'A')
OUT_MEL = ((0, 0, 1, 81), (0, 1, 1, 78), (0, 2, 1, 74), (0, 3, 1, 78), (0, 4, 2, 81), (0, 6, 1, 83), (0, 7, 1, 81),
           (1, 0, 2, 79), (1, 2, 1, 83), (1, 3, 2, 86), (1, 5, 1, 83), (1, 6, 2, 79),
           (2, 0, 1, 76), (2, 1, 1, 78), (2, 2, 1, 79), (2, 3, 1, 81), (2, 4, 2, 85), (2, 6, 1, 81), (2, 7, 1, 76),
           (3, 0, 2, 74), (3, 2, 1, 78), (3, 3, 1, 81), (3, 4, 3, 86),
           (4, 0, 1, 78), (4, 1, 1, 81), (4, 2, 2, 86), (4, 4, 1, 85), (4, 5, 1, 81), (4, 6, 2, 78),
           (5, 0, 2, 78), (5, 2, 1, 74), (5, 3, 1, 78), (5, 4, 2, 83), (5, 6, 1, 81), (5, 7, 1, 78),
           (6, 0, 1, 79), (6, 1, 1, 83), (6, 2, 1, 86), (6, 3, 1, 83), (6, 4, 1, 79), (6, 5, 1, 76), (6, 6, 1, 79),
           (6, 7, 1, 83), (7, 0, 2, 81), (7, 2, 1, 85), (7, 3, 3, 88), (7, 7, 1, 81))


def bed_outro_tune(n, it, rng):
    s16 = 60.0 / 120.0 / 4.0
    bar = 16 * s16
    dur = n / SR
    uke, mel, bass, drm = (np.zeros((2, n)) for _ in range(4))
    STRUM = ((0, True, 1.0), (3, False, 0.5), (4, True, 0.75), (6, False, 0.55), (8, True, 0.9),
             (10, False, 0.5), (11, True, 0.55), (12, True, 0.8), (14, False, 0.6))
    K = kick(rng, f_hi=130.0, f_lo=55.0, tau_p=0.02, tau_a=0.12, dur=0.3, click=0.2, drive=1.4)
    SN = [snap(rng) for _ in range(2)]
    SH = [shaker(rng, 0.08) for _ in range(3)]
    WB = (woodblock(1150.0), woodblock(850.0))
    nb = int(dur / bar) + 1
    for b in range(nb):
        ch = OUT_CH[b % 8]
        b0 = b * bar
        for k, (p, down, v) in enumerate(STRUM):
            nxt = STRUM[k + 1][0] if k + 1 < len(STRUM) else 16
            _strum(uke, ch, ns(b0 + p * s16), down, v, rng, (nxt - p) * s16 + 0.03, bright=0.25)
        r = ROOTS[ch]
        fifth = r + 7 if r < 43 else r - 5
        for p, m, v in ((0, r, 1.0), (3, r, 0.55), (4, fifth, 0.8), (6, r + 12, 0.6),
                        (8, r, 0.9), (11, r, 0.55), (12, fifth, 0.8), (14, r + 12, 0.6)):
            add_at(bass, _bass_pluck(m, 2 * s16 + 0.02) * v, ns(b0 + p * s16))
        for p in range(16):
            pos = ns(b0 + p * s16)
            if p in (0, 8) or (p == 14 and b % 2 == 1):
                add_at(drm, K * 0.9, pos)
            if p in (4, 12):
                add_at(drm, pan2(SN[p // 8] * 0.55, 0.15), pos)
            add_at(drm, pan2(SH[p % 3] * (0.3 if p % 2 else 0.18), 0.5), pos)
            if b % 4 == 3 and p in (7, 15):
                add_at(drm, pan2(WB[p // 8] * 0.4, -0.45), pos)
    e8 = 2 * s16
    for (b, p, L, m) in OUT_MEL:
        for rep in range(nb // 8 + 1):
            t0 = (rep * 8 + b) * bar + p * e8
            if t0 < dur:
                pos = ns(t0)
                _place_note(mel, bell(mtof(m), 1.0), pos, L * e8 + 0.25, 0.8, 0.2)
                x = ks_pluck(mtof(m), 1.2, t60=1.0, bright=0.2, pick=0.13, soft=0.2, seed=0)
                _place_note(mel, x, pos, L * e8 + 0.1, 0.45, -0.1)
    out = (0.6 * unit(_uke_body(uke)) + 0.75 * unit(mel) + 0.5 * unit(bass)
           + 0.55 * drm / (np.abs(drm).max() + 1e-9))
    return hp(out, 35.0)


# ----------------------------------------------------------------------------------------------
# SFX.  Signature: fn(rng, dur) -> mono (n,) or stereo (2, n).  dur = natural or cue length.
# ----------------------------------------------------------------------------------------------
def sfx_whoosh(rng, dur):
    n = ns(dur)
    u = tvec(n) / dur
    e = np.where(u < 0.6, sstep(u / 0.6) ** 1.5, (1.0 - sstep((u - 0.6) / 0.4)) ** 1.3)
    fc = 450.0 * (1.0 + 5.5 * e)
    x = sweep_bp(pink(rng, n), fc, q=1.3, nb=8) * e
    x += 0.35 * lp(pink(rng, n), 700.0) * e ** 2
    return fade(pan2(x, -0.6 + 1.2 * u), 0.003, 0.01)


def sfx_pop(rng, dur):
    n = ns(dur)
    t = tvec(n)
    f = rng.uniform(0.95, 1.05) * (350.0 + 850.0 * sstep(t / 0.025))
    x = (sine(f, n) + 0.2 * sine(2 * f, n)) * env_perc(n, 0.001, 0.022)
    x += 0.25 * hp(rng.standard_normal(n), 3000.0) * burst(t, 0.0, 0.0015, 0.0002)
    return fade(x, 0.0005, 0.01)


def sfx_shutter(rng, dur):
    n = ns(dur)
    t = tvec(n)
    x = np.zeros(n)
    for t0, a, br in ((0.0, 1.0, 1.0), (0.075, 0.75, 1.3)):
        nz = rng.standard_normal(n) * burst(t, t0, 0.005, 0.0002)
        x += a * (reson(nz, 3200.0 * br, 4.0) + 0.7 * reson(nz, 5500.0 * br, 5.0) + 0.3 * hp(nz, 2000.0))
        x += 0.4 * a * np.sin(TAU * 180.0 * (t - t0)) * burst(t, t0, 0.012, 0.0005)
    x += 0.12 * bp(rng.standard_normal(n), 1000.0, 3000.0) * env_ahr(n, 0.005, 0.03, 0.03) * (t > 0.01)
    return fade(lp(x, 12000.0), 0.0003, 0.02)


def sfx_thunder(rng, dur):
    n = ns(dur)
    t = tvec(n)
    crack = np.zeros((2, n))
    for j in range(int(rng.integers(5, 9))):
        t0 = 0.0 if j == 0 else rng.uniform(0.01, 0.25)
        a = 1.0 if j == 0 else rng.uniform(0.3, 0.8)
        crack += a * hp(white(rng, n, 2), 400.0) * burst(t, t0, rng.uniform(0.005, 0.02), 0.0005)
    roll = 0.75 + 0.25 * np.tanh(1.5 * ctrl_noise(n, 2.5, rng))
    renv = sstep(t / 0.3) * np.exp(-np.maximum(t - 0.3, 0) / 0.9) * roll
    renv += 0.5 * bumps(n, [rng.uniform(0.8, 1.4), rng.uniform(1.6, 2.2)], 0.25, 0.4)
    rumble = lp(brown(rng, n, 2), 260.0, 2) + 1.0 * lp(pink(rng, n, 2), 1200.0, 2)
    rumble += 0.6 * bp(pink(rng, n, 2), 250.0, 2000.0) * renv ** 0.5
    boom = sine(42.0 * (1 + 0.5 * np.exp(-t / 0.1)), n) * np.exp(-t / 0.8)
    x = 0.9 * crack / (np.abs(crack).max() + 1e-9) + unit(rumble) * renv * 0.45 + 0.35 * boom
    return fade(x, 0.0005, 0.4)


def sfx_record_scratch(rng, dur):
    n = ns(dur)
    t = tvec(n)
    # 'groove' = bright music-ish material read at a varying speed (back-and-forth scratch)
    m = ns(2.5)
    tg = tvec(m)
    groove = 0.6 * bp(pink(rng, m), 400.0, 6000.0)
    for f in (220.0, 277.2, 329.6, 440.0):
        groove += 0.25 * saw(f, m) * (0.6 + 0.4 * np.sin(TAU * 4.0 * tg))
    v = np.where(t < 0.32, 3.2 * np.sin(TAU * t / 0.32), 0.0)
    v += np.where((t >= 0.32) & (t < 0.5), 2.2 * np.sin(np.pi * (t - 0.32) / 0.18), 0.0)
    pos = np.clip(0.8 + np.cumsum(v) / SR, 0, 2.4)
    x = np.interp(pos * SR, np.arange(m), groove) * np.abs(v) ** 0.8 / 3.2
    x += 0.3 * hp(rng.standard_normal(n), 2500.0) * burst(t, 0.0, 0.004, 0.0003)
    x = lp(hp(x, 250.0), 7000.0)
    return fade(x, 0.001, 0.05)


def sfx_sting_dun(rng, dur):
    n = ns(dur)
    t = tvec(n)
    fc = 400.0 + 3200.0 * sstep(t / 0.03) * np.exp(-t / 0.6)
    out = np.zeros((2, n))
    for j, m in enumerate((36, 43, 48, 55, 60, 63)):
        for c, dc in enumerate((-7.0, 7.0)):
            out[c] += voice(mtof(m) * 2 ** (dc / 1200.0), n, fc, q=2.0, shape='saw', fmax=6000.0,
                            phases=[0.5 * j + c]) * (0.45 if j < 2 else 1.0)
    out = peq(out, 1200.0, 0.8, 5.0)
    out = out / (np.abs(out).max() + 1e-9) * env_perc(n, 0.012, 0.9)
    tp = timpani(65.4, rng, min(dur, 1.4))
    out[:, :len(tp)] += 0.2 * tp
    out += 0.12 * sine(48.0 * (1 + 0.5 * np.exp(-t / 0.07)), n) * np.exp(-t / 0.7)
    out += 0.3 * lp(white(rng, n, 2), 3000.0) * burst(t, 0.0, 0.03)
    return fade(np.tanh(1.2 * out), 0.0005, 0.3)


def sfx_wave_crash(rng, dur):
    n = ns(dur)
    t = tvec(n)
    hit = 0.35
    build = sstep(t / hit) ** 2 * (t < hit + 0.05)
    nz = pink(rng, n, 2)
    bfc = 300.0 + 2700.0 * sstep(t / hit)
    b = sweep_bp(nz, bfc, q=0.9, nb=6) * build
    imp = lp(brown(rng, n, 2), 180.0) * burst(t, hit, 0.12, 0.01)
    burst_ = lp(pink(rng, n, 2), 7000.0) * burst(t, hit, 0.18, 0.005)
    rough = 0.7 + 0.3 * np.tanh(ctrl_noise(n, 8.0, rng, csr=200.0))
    wash = bp(pink(rng, n, 2), 300.0, 8000.0) * burst(t, hit, 0.9, 0.08) * rough
    fz = [drop_kernel(rng, f, 0.001, 0.006) for f in (3000.0, 5000.0)]
    fizz = np.stack([hp(impulses(n, 1500.0 * burst(t, hit + 0.2, 1.2, 0.3), rng, fz), 2500.0) for _ in range(2)])
    x = 0.5 * unit(b) + 1.2 * unit(imp) + unit(burst_) + 0.8 * unit(wash) + 0.25 * unit(fizz)
    return fade(x, 0.002, 0.3)


def sfx_power_down(rng, dur):
    n = ns(dur)
    t = tvec(n)
    cut = 0.85
    f = 28.0 + 92.0 * np.exp(-3.0 * t / cut)
    fc = 600.0 + 3400.0 * np.exp(-2.5 * t / cut)
    buzz = voice(f, n, fc, q=1.4, shape='square', fmax=8000.0) * (1 + 0.25 * np.sin(TAU * 8.0 * t))
    whine = 0.5 * sine(180.0 + 1620.0 * np.exp(-2.2 * t / cut), n)
    e = env_ahr(n, 0.01, cut - 0.25, 0.22)
    x = (buzz / (np.abs(buzz).max() + 1e-9) + whine) * e
    clk = rng.standard_normal(n) * burst(t, cut, 0.004, 0.0002)
    x += 0.9 * hp(clk, 1500.0) + 0.6 * np.sin(TAU * 110.0 * (t - cut)) * burst(t, cut, 0.03, 0.001)
    return fade(x, 0.002, 0.04)


def sfx_cloth_flap(rng, dur):
    n = ns(dur)
    t = tvec(n)
    gust = 0.6 + 0.4 * np.tanh(1.2 * ctrl_noise(n, 1.2, rng))
    out = np.zeros((2, n))
    m = ns(0.08)
    tm = tvec(m)
    tt = rng.uniform(0, 0.05)
    while tt < dur:
        a = rng.uniform(0.4, 1.0) * gust[min(ns(tt), n - 1)]
        k = bp(rng.standard_normal(m), 250.0, 2500.0) * burst(tm, 0.0, rng.uniform(0.02, 0.045), 0.003)
        if rng.random() < 0.15:
            k += 0.8 * hp(rng.standard_normal(m), 1200.0) * burst(tm, 0.0, 0.008, 0.001)
        add_at(out, pan2(k * a, rng.uniform(-0.25, 0.25)), ns(tt))
        tt += rng.uniform(0.06, 0.11)
    flutter = bp(pink(rng, n), 300.0, 2000.0) * (0.5 + 0.5 * np.sin(TAU * 23.0 * t)) ** 3 * gust
    out += 0.25 * st(flutter) * (np.abs(out).max() + 1e-9) / (np.abs(flutter).max() + 1e-9)
    return fade(out, 0.05, 0.08)


def sfx_falling_whistle(rng, dur):
    n = ns(dur)
    t = tvec(n)
    f = 2200.0 * 0.3 ** (t / dur) * (1 + 0.005 * np.sin(TAU * 6.0 * t))
    x = sine(f, n) + 0.12 * sine(2 * f, n)
    x += 0.15 * unit(sweep_bp(rng.standard_normal(n), f, q=8.0, nb=8))
    x *= env_ahr(n, 0.08, dur - 0.2, 0.12) * (0.6 + 0.4 * t / dur)
    return fade(x, 0.002, 0.01)


def sfx_splash(rng, dur):
    n = ns(dur)
    t = tvec(n)
    thump = lp(brown(rng, n), 200.0) * burst(t, 0.0, 0.06, 0.002)
    bur = lp(pink(rng, n, 2), 6000.0) * burst(t, 0.0, 0.15, 0.002)
    spray = bp(pink(rng, n, 2), 1500.0, 8000.0) * burst(t, 0.02, 0.35, 0.01)
    spray *= 0.7 + 0.3 * np.tanh(ctrl_noise(n, 12.0, rng, csr=200.0))
    drops = np.zeros((2, n))
    for _ in range(26):
        t0 = 0.05 + rng.exponential(0.3)
        if t0 > dur - 0.1:
            continue
        m = ns(rng.uniform(0.015, 0.04))
        tm = tvec(m)
        f0 = rng.uniform(600, 1500)
        y = sine(f0 * (1 + 1.5 * tm / tm[-1]), m) * np.sin(np.pi * tm / tm[-1]) ** 2
        add_at(drops, pan2(y * rng.uniform(0.3, 1.0) * np.exp(-t0 / 0.6), rng.uniform(-0.6, 0.6)), ns(t0))
    x = 0.9 * st(unit(thump)) + unit(bur) + 0.7 * unit(spray)
    x = x + 0.35 * drops / (np.abs(drops).max() + 1e-9)
    return fade(x, 0.001, 0.1)


def sfx_bubbles(rng, dur):
    n = ns(dur)
    out = np.zeros((2, n))
    tt = rng.uniform(0, 0.05)
    while tt < dur - 0.08:
        for g in range(int(rng.integers(1, 4))):
            d = rng.uniform(0.02, 0.06)
            m = ns(d)
            tm = tvec(m)
            f0 = math.exp(rng.uniform(math.log(250), math.log(1100)))
            y = sine(f0 * (1 + 1.2 * tm / d), m) * env_perc(m, 0.002, d / 3)
            add_at(out, pan2(fade(y, 0.001, 0.005) * rng.uniform(0.4, 1.0), rng.uniform(-0.5, 0.5)), ns(tt + g * 0.035))
        tt += rng.uniform(0.06, 0.16)
    out = lp(out, 3000.0)
    out += 0.08 * (np.abs(out).max() + 1e-9) * unit(lp(brown(rng, n, 2), 200.0))
    return fade(out, 0.03, 0.06)


def sfx_iris_out(rng, dur):
    n = ns(dur)
    t = tvec(n)
    f = 160.0 + 260.0 * np.exp(-t / 0.18)
    fc = 600.0 + 3000.0 * np.exp(-t / 0.15)
    x = voice(f, n, fc, q=3.0, shape='square', fmax=8000.0)
    x = x / (np.abs(x).max() + 1e-9) * env_perc(n, 0.005, 0.25)
    x += 0.3 * sine(60.0, n) * env_perc(n, 0.003, 0.08)
    return fade(np.tanh(1.3 * x), 0.001, 0.08)


def sfx_seagull(rng, dur):
    n = ns(dur)
    x = np.zeros(n)
    for t0, d in ((0.0, 0.28), (0.38, 0.27), (0.72, 0.42)):
        m = ns(d)
        tm = tvec(m)
        u = tm / d
        f = np.where(u < 0.3, 1150.0 + 600.0 * sstep(u / 0.3), 1750.0 - 750.0 * sstep((u - 0.3) / 0.7))
        f = f * (1 + 0.03 * ctrl_noise(m, 40.0, rng, csr=400.0)) * rng.uniform(0.97, 1.03)

        def amps(k, fk):
            return (1.0 / k) * (0.3 + np.exp(-0.5 * ((fk - 2600.0) / 900.0) ** 2))
        y = additive(f, amps, kmax=8, fmax=9000.0)
        y *= (1 + 0.3 * np.sin(TAU * 70.0 * tm)) * env_ahr(m, 0.015, d - 0.08, 0.06)
        add_at(x, y, ns(t0))
    return fade(lp(x, 6000.0), 0.002, 0.03)


def sfx_chirp(rng, dur):
    n = ns(dur)
    x = np.zeros(n)
    m = ns(0.12)
    tm = tvec(m)
    for t0, sc in ((0.0, 1.0), (0.2, 0.94)):
        f = sc * rng.uniform(0.97, 1.03) * np.where(tm < 0.01, 3800.0 + 400.0 * tm / 0.01,
                                                    2300.0 + 1900.0 * np.exp(-(tm - 0.01) / 0.03))
        y = (sine(f, m) + 0.1 * sine(2 * f, m)) * env_perc(m, 0.004, 0.035)
        add_at(x, y, ns(t0))
    return fade(x, 0.001, 0.02)


def sfx_crab_steps(rng, dur):
    n = ns(dur)
    out = np.zeros((2, n))
    m = ns(0.02)
    tm = tvec(m)
    tt, side = 0.02, 1.0
    while tt < dur - 0.03:
        for j in range(4):
            nz = rng.standard_normal(m) * burst(tm, 0.0, 0.0025, 0.0002)
            k = hp(nz, 2000.0) + 0.8 * reson(nz, rng.uniform(2500, 4500), 6.0)
            k += 0.3 * np.sin(TAU * 1200.0 * tm) * burst(tm, 0.0, 0.004, 0.0003)
            add_at(out, pan2(k * rng.uniform(0.5, 1.0), 0.15 * side), ns(tt + j * 0.025))
        tt += 0.1 + rng.uniform(0.04, 0.1)
        side = -side
    return fade(lp(out, 9000.0), 0.005, 0.02)


def sfx_crickets(rng, dur):
    n = ns(dur)
    out = np.zeros((2, n))
    pm = ns(0.018)
    for fc, per, pan, off in ((4400.0, 0.55, -0.4, 0.05), (4900.0, 0.7, 0.5, 0.3)):
        pk = np.sin(TAU * fc * tvec(pm)) * np.sin(np.pi * np.arange(pm) / pm) ** 2
        tt = off
        while tt < dur - 0.1:
            for j in range(3):
                add_at(out, pan2(pk * (0.85 + 0.15 * rng.random()), pan), ns(tt + j * 0.03))
            tt += per * rng.uniform(0.95, 1.05)
    return fade(out, 0.02, 0.05)


def sfx_slap(rng, dur):
    n = ns(dur)
    t = tvec(n)
    nz = bp(rng.standard_normal(n), 600.0, 6000.0) * burst(t, 0.0, 0.018, 0.0005)
    nz = peq(nz, 2000.0, 1.0, 5.0)
    body = (np.sin(TAU * 160.0 * t) + 0.3 * np.sin(TAU * 320.0 * t)) * burst(t, 0.0, 0.03, 0.001)
    flesh = lp(rng.standard_normal(n), 500.0) * burst(t, 0.0, 0.025, 0.001)
    x = unit(nz) + 0.5 * body + 0.6 * unit(flesh)
    return fade(x, 0.0003, 0.05)


def sfx_sad_trombone(rng, dur):
    n = ns(dur)
    out = np.zeros(n)
    notes = ((0.0, 0.42, 58), (0.46, 0.42, 57), (0.92, 0.42, 56), (1.38, max(0.6, dur - 1.42), 55))
    for i, (t0, d, m) in enumerate(notes):
        last = i == 3
        k = ns(d)
        tk = tvec(k)
        cents = -60.0 * np.exp(-tk / 0.05)
        if last:
            depth = 45.0 * sstep(tk / 0.4)
            cents = cents + depth * np.sin(TAU * 5.5 * tk) - 30.0 * sstep((tk - d + 0.6) / 0.6)
        f = mtof(m) * 2 ** (cents / 1200.0)
        fc = 450.0 + 1350.0 * sstep(tk / 0.15) * (0.75 + 0.25 * np.exp(-tk / 0.3))
        if last:
            fc = fc * (0.75 + 0.25 * np.sin(TAU * 5.5 * tk - 0.6))
        y = voice(f, k, fc, q=1.5, shape='saw', fmax=9000.0)
        y += 0.03 * bp(rng.standard_normal(k), 1000.0, 2000.0)
        y *= env_ahr(k, 0.03, d - (0.5 if last else 0.1), 0.45 if last else 0.06)
        add_at(out, y, ns(t0))
    return fade(out, 0.002, 0.05)


def sfx_pin_drop(rng, dur):
    n = ns(dur)
    x = np.zeros(n)
    m = ns(0.08)
    tm = tvec(m)
    add_at(x, 0.25 * sine(1800.0 * 0.5 ** (tm / 0.08), m) * env_ahr(m, 0.01, 0.04, 0.03), 0)
    m = ns(0.15)
    tm = tvec(m)
    ping = (np.sin(TAU * 2600.0 * tm) + 0.3 * np.sin(TAU * 2600.0 * 4.1 * tm)) * env_perc(m, 0.0005, 0.04)
    ping += 0.4 * hp(rng.standard_normal(m), 3000.0) * burst(tm, 0.0, 0.002, 0.0002)
    add_at(x, ping, ns(0.08))
    for t0, a, f0, d in ((0.22, 0.8, 700.0, 0.09), (0.36, 0.45, 760.0, 0.07)):
        m = ns(d)
        tm = tvec(m)
        f = f0 * (1 + 0.17 * sstep(tm / d))
        add_at(x, a * (sine(f, m) + 0.25 * sine(2 * f, m)) * env_ahr(m, 0.004, d * 0.4, d * 0.5), ns(t0))
    add_at(x, 0.15 * ping[:ns(0.05)], ns(0.45))
    return fade(x, 0.001, 0.02)


def sfx_rustle(rng, dur):
    n = ns(dur)
    act = np.clip(0.5 + 0.5 * np.tanh(1.5 * ctrl_noise(n, 2.5, rng)), 0, 1)
    kers = [hp(fade(rng.standard_normal(ns(d)) * np.exp(-tvec(ns(d)) / (d / 3)), 0.0001, 0.0005), 2000.0)
            for d in (0.001, 0.002, 0.003)]
    crk = np.stack([impulses(n, 300.0 * act, rng, kers) for _ in range(2)])
    sw = bp(pink(rng, n, 2), 800.0, 5000.0) * np.clip(ctrl_noise(n, 5.0, rng), 0, None) * act
    x = lp(unit(crk) + 0.8 * unit(sw), 10000.0)
    return fade(x, 0.05, 0.08)


def sfx_horror_sting(rng, dur):
    n = ns(dur)
    t = tvec(n)
    boom = np.tanh(2.0 * sine(55.0 * (1 - 0.36 * sstep(t / 0.6)), n) * np.exp(-t / 0.9))
    boom += 0.5 * lp(rng.standard_normal(n), 400.0) * burst(t, 0.0, 0.08, 0.001)
    scr = np.zeros((2, n))
    slide = 1 - 0.03 * t / dur
    for j, f in enumerate((1760.0, 1865.0, 2489.0, 2637.0)):
        vib = 1 + 0.015 * np.sin(TAU * (7.0 + 0.7 * j) * t + j) + 0.004 * ctrl_noise(n, 20.0, rng, csr=200.0)
        y = voice(f * vib * slide, n, 5000.0, q=1.0, shape='saw', fmax=11000.0)
        scr += pan2(y, (-0.6, 0.6, -0.25, 0.3)[j])
    scr = lp(scr, 7000.0) * env_perc(n, 0.02, 0.8) * (0.8 + 0.2 * np.sin(TAU * 13.0 * t))
    x = 1.0 * scr / (np.abs(scr).max() + 1e-9) + 0.6 * boom / (np.abs(boom).max() + 1e-9)
    return fade(x, 0.001, 0.3)


def sfx_heartbeat(rng, dur):
    n = ns(dur)
    x = np.zeros(n)
    per = 60.0 / 70.0

    def thump(f_hi, f_lo, a, tau):
        m = ns(0.25)
        tm = tvec(m)
        y = sine(f_lo + (f_hi - f_lo) * np.exp(-tm / 0.04), m) * env_perc(m, 0.004, tau)
        y += 0.4 * lp(rng.standard_normal(m), 150.0) * burst(tm, 0.0, 0.04, 0.003)
        y = np.tanh(4.0 * y)
        y += 0.12 * unit(bp(rng.standard_normal(m), 150.0, 700.0) * burst(tm, 0.0, 0.025, 0.002))
        return fade(y * a, 0.001, 0.05)
    lub, dub = thump(90.0, 55.0, 1.0, 0.07), thump(100.0, 60.0, 0.7, 0.06)
    tt = 0.02
    while tt < dur - 0.2:
        add_at(x, lub, ns(tt))
        add_at(x, dub, ns(tt + 0.26))
        tt += per
    return fade(lp(x, 900.0), 0.005, 0.05)


def sfx_damage(rng, dur):
    n = ns(dur)
    t = tvec(n)
    f = 900.0 * 0.25 ** (np.floor(t / 0.02) * 0.02 / 0.32)        # stepped, NES style
    x = voice(f, n, 6000.0, q=0.707, shape='pulse25', fmax=12000.0)
    x *= env_ahr(n, 0.002, dur - 0.08, 0.06) * (0.8 + 0.2 * np.sign(np.sin(TAU * 30.0 * t)))
    return fade(lp(x, 7000.0), 0.001, 0.01)


def sfx_boing(rng, dur):
    n = ns(dur)
    t = tvec(n)
    base = 150.0 + 180.0 * sstep(t / 0.06)
    f = base * (1 + 0.35 * np.exp(-t / 0.25) * np.sin(TAU * 11.0 * t))
    fc = f * 4.0
    x = voice(f, n, fc, q=2.5, shape='tri', fmax=9000.0) + 0.6 * voice(f, n, fc, q=2.5, shape='saw', fmax=9000.0)
    x = x / (np.abs(x).max() + 1e-9) + 0.15 * sine(f * 2.76, n) * np.exp(-t / 0.05)
    return fade(x * env_perc(n, 0.003, 0.25), 0.001, 0.03)


def sfx_ui_click(rng, dur):
    n = ns(dur)
    t = tvec(n)
    x = np.sin(TAU * 1900.0 * t) * env_perc(n, 0.0005, 0.006) + 0.5 * np.sin(TAU * 900.0 * t) * env_perc(n, 0.001, 0.01)
    x += 0.2 * hp(rng.standard_normal(n), 4000.0) * burst(t, 0.0, 0.001, 0.0002)
    return fade(x, 0.0003, 0.01)


def sfx_glitch(rng, dur):
    n = ns(dur)
    out = np.zeros((2, n))
    tt = 0.0
    while tt < dur - 0.02:
        d = min(rng.uniform(0.02, 0.05), dur - tt)
        m = ns(d)
        kind = int(rng.integers(0, 4))
        if kind == 0:
            y = np.round(pulse(rng.uniform(200, 2000), m) * 3) / 3
        elif kind == 1:
            hold = int(rng.integers(8, 24))
            y = np.repeat(rng.uniform(-1, 1, m // hold + 1), hold)[:m]
        elif kind == 2:
            y = pulse(rng.uniform(60, 120), m, 0.2)
        else:
            y = np.zeros(m)
        side = rng.choice([-0.7, 0.0, 0.7])
        add_at(out, pan2(fade(y, 0.0015, 0.0015) * rng.uniform(0.5, 1.0), side), ns(tt))
        tt += d
    return fade(lp(hp(out, 150.0), 9000.0), 0.001, 0.01)


def sfx_logo_hit(rng, dur):
    n = ns(dur)
    t = tvec(n)
    hit = 0.35
    e = sstep(t / hit) ** 2 * (t < hit + 0.02)
    wh = sweep_bp(pink(rng, n, 2), 600.0 + 3400.0 * sstep(t / hit), q=1.2, nb=7) * e
    kk = sine(50.0 + 70.0 * np.exp(-(t - hit).clip(0) / 0.03), n) * burst(t, hit, 0.15, 0.001)
    crack = bp(white(rng, n, 2), 1000.0, 6000.0) * burst(t, hit, 0.06, 0.0005)
    cym = np.zeros((2, n))
    for f in (205.3, 304.4, 369.6, 522.7, 540.0, 800.0):
        for c in range(2):
            cym[c] += pulse(f * 5.1 * (1 + 0.004 * c), n)
    cym = bp(cym + 0.6 * white(rng, n, 2), 3000.0, 12000.0) * burst(t, hit, 0.45, 0.001)
    ting = sum(np.sin(TAU * mtof(m) * t) for m in (84, 88, 91)) * burst(t, hit, 0.35, 0.002)
    x = 0.5 * unit(wh) + 1.0 * kk + 0.6 * unit(crack) + 0.45 * unit(cym) + 0.25 * ting
    return fade(x, 0.002, 0.15)


# ----------------------------------------------------------------------------------------------
# registry
# ----------------------------------------------------------------------------------------------
# bed name: (fn, target LUFS at gain 0, reverb send, default intensity curve when no ramp)
BEDS = {
    'party_funk': (bed_party_funk, -11.0, 0.10, None),
    'sea_calm': (bed_sea_calm, -17.0, 0.0, None),
    'wind': (bed_wind, -15.0, 0.0, None),
    'rain': (bed_rain, -16.0, 0.0, None),
    'storm_tension': (bed_storm_tension, -13.0, 0.22, (0.5, 1.0)),
    'ocean_rough': (bed_ocean_rough, -14.0, 0.0, None),
    'beach_waves': (bed_beach_waves, -16.0, 0.04, None),
    'island_ukulele': (bed_island_ukulele, -12.0, 0.18, None),
    'jungle': (bed_jungle, -17.0, 0.18, None),
    'mystery_drone': (bed_mystery_drone, -15.0, 0.30, None),
    'outro_tune': (bed_outro_tune, -11.0, 0.15, None),
}

# sfx name: (fn, natural length s, loop-like (uses dur), target short-term LUFS, reverb send, hit offset s)
SFX = {
    'whoosh': (sfx_whoosh, 0.45, False, -14.0, 0.10, 0.27),
    'pop': (sfx_pop, 0.10, False, -13.0, 0.12, 0.0),
    'shutter': (sfx_shutter, 0.22, False, -14.0, 0.10, 0.0),
    'thunder': (sfx_thunder, 3.2, False, -10.0, 0.22, 0.0),
    'record_scratch': (sfx_record_scratch, 0.6, False, -11.0, 0.08, 0.0),
    'sting_dun': (sfx_sting_dun, 2.2, False, -10.0, 0.35, 0.0),
    'wave_crash': (sfx_wave_crash, 3.2, False, -10.0, 0.12, 0.35),
    'power_down': (sfx_power_down, 1.0, False, -13.0, 0.20, 0.85),
    'cloth_flap': (sfx_cloth_flap, 2.0, True, -14.0, 0.05, 0.0),
    'falling_whistle': (sfx_falling_whistle, 1.2, False, -14.0, 0.15, 0.0),
    'splash': (sfx_splash, 1.3, False, -12.0, 0.15, 0.0),
    'bubbles': (sfx_bubbles, 1.5, True, -15.0, 0.10, 0.0),
    'iris_out': (sfx_iris_out, 0.8, False, -12.0, 0.20, 0.0),
    'seagull': (sfx_seagull, 1.2, False, -13.0, 0.30, 0.0),
    'chirp': (sfx_chirp, 0.5, False, -14.0, 0.25, 0.0),
    'crab_steps': (sfx_crab_steps, 1.5, True, -16.0, 0.10, 0.0),
    'crickets': (sfx_crickets, 3.0, True, -17.0, 0.30, 0.0),
    'slap': (sfx_slap, 0.2, False, -13.0, 0.18, 0.0),
    'sad_trombone': (sfx_sad_trombone, 2.6, False, -12.0, 0.20, 0.0),
    'pin_drop': (sfx_pin_drop, 0.6, False, -13.0, 0.15, 0.08),
    'rustle': (sfx_rustle, 1.5, True, -15.0, 0.12, 0.0),
    'horror_sting': (sfx_horror_sting, 2.6, False, -11.0, 0.40, 0.0),
    'heartbeat': (sfx_heartbeat, 3.4, True, -14.0, 0.05, 0.0),
    'damage': (sfx_damage, 0.36, False, -13.0, 0.10, 0.0),
    'boing': (sfx_boing, 0.65, False, -12.0, 0.15, 0.0),
    'ui_click': (sfx_ui_click, 0.06, False, -22.0, 0.10, 0.0),
    'glitch': (sfx_glitch, 0.3, False, -14.0, 0.05, 0.0),
    'logo_hit': (sfx_logo_hit, 1.3, False, -10.0, 0.30, 0.35),
}

SFX_PEAK_CAP = float(db2a(-3.0))   # sfx peak at gain_db 0 (pre-master)
RAMP_DB = 15.0          # ramp intensity 0 -> -15 dB, 1 -> 0 dB
TARGET_LUFS = -15.0
TP_CEIL_DB = -1.0


def warn(msg):
    print('WARNING: ' + msg, file=sys.stderr)


# ----------------------------------------------------------------------------------------------
# mixing
# ----------------------------------------------------------------------------------------------
def _fade_curve(k, depth_db=30.0):
    """0 -> 1, linear in dB over depth_db, exactly 0 at the first sample."""
    u = np.arange(k) / k
    lo = 10.0 ** (-depth_db / 20.0)
    return (10.0 ** (depth_db * (u - 1.0) / 20.0) - lo) / (1.0 - lo)


def apply_bed_fades(x, fin, fout):
    n = x.shape[-1]
    a = min(ns(max(fin, 0.005)), n // 2)
    b = min(ns(max(fout, 0.005)), n - a)
    x[..., :a] *= _fade_curve(a)
    x[..., n - b:] *= _fade_curve(b)[::-1]
    return x


def apply_muffle(x, t0, intervals, xf=0.15, fc=350.0):
    n = x.shape[-1]
    idx = np.arange(n)
    m = np.zeros(n)
    k = ns(xf)
    for iv in intervals:
        try:
            a, b = float(iv[0]) - t0, float(iv[1]) - t0
        except (TypeError, ValueError, IndexError):
            warn('bad muffle interval %r' % (iv,))
            continue
        if b <= 0 or a >= n / SR or b <= a:
            continue
        ia, ib = int(round(a * SR)), int(round(b * SR))
        m = np.maximum(m, np.clip((idx - ia) / k, 0, 1) * np.clip((ib - idx) / k, 0, 1))
    if m.max() <= 0:
        return x
    m = sstep(m)
    nz = np.flatnonzero(m > 0)
    s, e = max(0, nz[0] - SR // 2), min(n, nz[-1] + SR // 2)
    seg = x[..., s:e]
    filt = lp0(seg, fc, 4) * 1.25
    y = x.copy()
    y[..., s:e] = seg * (1.0 - m[s:e]) + filt * m[s:e]
    return y


_IR = None


def make_ir(rt60=1.1, length=1.6, predelay=0.012):
    global _IR
    if _IR is None:
        rng = np.random.default_rng(20240611)
        n = ns(length)
        t = tvec(n)
        nz = rng.standard_normal((2, n))
        lo_ = lp(nz, 1800.0, 2)
        ir = lo_ * 10.0 ** (-3.0 * t / rt60) + 0.7 * (nz - lo_) * 10.0 ** (-3.0 * t / (rt60 * 0.45))
        ir *= sstep(t / 0.008)
        ir = hp(ir, 150.0)
        ir = fade(ir, 0.0, 0.05)
        ir /= np.sqrt(np.sum(ir ** 2, axis=1, keepdims=True))
        _IR = np.concatenate([np.zeros((2, ns(predelay))), ir], axis=1)
    return _IR


def reverb(send):
    act = np.flatnonzero(np.any(send != 0.0, axis=0))
    out = np.zeros_like(send)
    if len(act) == 0:
        return out
    a0, a1 = act[0], act[-1] + 1
    ir = make_ir()
    s = send[:, a0:a1]
    N = send.shape[1]
    m = min(N - a0, s.shape[1] + ir.shape[1] - 1)
    out[0, a0:a0 + m] = signal.oaconvolve(0.75 * s[0] + 0.25 * s[1], ir[0])[:m]
    out[1, a0:a0 + m] = signal.oaconvolve(0.25 * s[0] + 0.75 * s[1], ir[1])[:m]
    return out


def render_bed(name, n, it, variant=0):
    """raw bed -> crest-limited ('glue') -> normalised to its target loudness (before ramp level,
    muffle, fades and cue gain)."""
    fn, target, _, _ = BEDS[name]
    x = squash(sanitize(fn(n, it, mkrng('bed', name, variant))), 15.0, 3.0)
    L = loudness_integrated(x)
    if L > -70.0:
        x *= db2a(target - L)
    return x


_SFX_CACHE = {}


def render_sfx(name, dur, variant):
    fn, nat, loop, target, _, _ = SFX[name]
    d = float(dur) if (loop and dur) else nat
    d = max(0.05, min(d, 120.0))
    key = (name, round(d, 3), variant)
    x = _SFX_CACHE.get(key)
    if x is None:
        x = sanitize(fn(mkrng('sfx', name, variant), d))
        x = fade(hp(x, 25.0, 2), 0.0, 0.003)
        L = loudness_short_max(x)
        if L > -70:
            x = x * db2a(target - L)
        pk = float(np.abs(x).max())
        if pk > SFX_PEAK_CAP:
            x = x * (SFX_PEAK_CAP / pk)
        _SFX_CACHE[key] = x
    return x


# ----------------------------------------------------------------------------------------------
# mastering
# ----------------------------------------------------------------------------------------------
def peak_env(x, thr):
    """per-sample linked peak with 4x oversampled (true) peaks where |x| > thr."""
    a = np.abs(x).max(axis=0)
    pk = a.copy()
    idx = np.flatnonzero(a > thr)
    if len(idx) == 0:
        return pk
    br = np.flatnonzero(np.diff(idx) > 4800)
    for s, e in zip(np.r_[idx[0], idx[br + 1]], np.r_[idx[br], idx[-1]]):
        s0, e0 = max(0, s - 512), min(len(a), e + 513)
        up = signal.resample_poly(x[:, s0:e0], 4, 1, axis=1)
        pk[s0:e0] = np.maximum(pk[s0:e0], np.abs(up).reshape(x.shape[0], -1, 4).max(axis=(0, 2)))
    return pk


def true_peak(x):
    m = float(np.abs(x).max())
    return 0.0 if m == 0 else float(peak_env(x, m * 0.5).max())


def limiter(x, ceiling, look=0.01):
    """look-ahead brick-wall on true peaks: min-filter + box smoothing keeps gain <= required gain."""
    pk = peak_env(x, ceiling * 0.5)
    g = np.minimum(1.0, ceiling / np.maximum(pk, 1e-12))
    if g.min() >= 1.0:
        return x, 0.0
    W = 2 * ns(look) + 1
    g = uniform_filter1d(minimum_filter1d(g, size=W, mode='nearest'), size=W, mode='nearest')
    return x * np.minimum(g, 1.0), a2db(g.min())


def softclip(x, ceiling):
    knee = 0.9 * ceiling
    ax = np.abs(x)
    over = ax > knee
    if not over.any():
        return x
    y = x.copy()
    r = ceiling - knee
    y[over] = np.sign(x[over]) * (knee + r * np.tanh((ax[over] - knee) / r))
    return y


def master(mix, target=TARGET_LUFS, tp_db=TP_CEIL_DB):
    mix = hp(mix, 22.0, 2)
    mix = mix - mix.mean(axis=1, keepdims=True)
    L0 = loudness_integrated(mix)
    info = {'lufs_in': L0}
    if L0 < -69.0:
        info.update(gain_db=0.0, gr_db=0.0, lufs=L0, tp_db=a2db(true_peak(mix)))
        return mix, info
    ceiling = float(db2a(tp_db - 0.3))
    gain = target - L0
    for _ in range(4):
        y, gr = limiter(mix * db2a(gain), ceiling)
        L = loudness_integrated(y)
        if abs(L - target) < 0.2 or gain - (target - L0) > 3.0:
            break
        gain += target - L
    y = fade(softclip(y, ceiling), 0.005, 0.03)          # file starts/ends exactly at 0
    tp = true_peak(y)
    if tp > db2a(tp_db - 0.1):
        y = y * (float(db2a(tp_db - 0.15)) / tp)
        tp = true_peak(y)
    info.update(gain_db=gain, gr_db=gr, lufs=loudness_integrated(y), tp_db=a2db(tp))
    return y, info


def write_wav(path, x):
    rng = np.random.default_rng(1)
    d = (rng.random(x.shape) - rng.random(x.shape)) / 32767.0       # TPDF dither
    q = np.clip(np.round((x + d) * 32767.0), -32768, 32767).astype(np.int16)
    wavfile.write(path, SR, np.ascontiguousarray(q.T))


# ----------------------------------------------------------------------------------------------
# cue rendering
# ----------------------------------------------------------------------------------------------
def render(cues, verbose=True):
    t_start = time.time()
    beds = cues.get('beds') or []
    sfxs = cues.get('sfx') or []
    dur = cues.get('duration')
    if dur is None:
        ends = [float(b.get('t1', 0)) for b in beds]
        ends += [float(s.get('t', 0)) + SFX[s['name']][1] for s in sfxs if s.get('name') in SFX]
        dur = max(ends + [1.0])
    dur = float(dur)
    N = ns(dur)
    dry = np.zeros((2, N))
    send = np.zeros((2, N))
    stems = []
    occ = {}
    for b in beds:
        name = b.get('name')
        if name not in BEDS:
            warn('unknown bed %r skipped' % name)
            continue
        fn, target, rsend, dramp = BEDS[name]
        t0 = max(0.0, float(b.get('t0', 0.0)))
        t1 = min(dur, float(b.get('t1', dur)))
        if t1 - t0 < 0.02:
            warn('bed %r has no duration inside the timeline, skipped' % name)
            continue
        s0 = int(round(t0 * SR))
        n = min(ns(t1 - t0), N - s0)
        k = occ.get(name, 0)
        occ[name] = k + 1
        ramp = b.get('ramp')
        r = ramp if ramp is not None else dramp
        it = np.clip(np.linspace(float(r[0]), float(r[1]), n), 0, 1) if r is not None else np.ones(n)
        tb = time.time()
        x = render_bed(name, n, it, k)
        if ramp is not None:
            x *= db2a(-RAMP_DB * (1.0 - it))
        if b.get('muffle'):
            x = apply_muffle(x, t0, b['muffle'])
        apply_bed_fades(x, float(b.get('fade_in', 0.05)), float(b.get('fade_out', 0.05)))
        x *= db2a(float(b.get('gain_db', 0.0)))
        dry[:, s0:s0 + n] += x
        if rsend > 0:
            send[:, s0:s0 + n] += rsend * x
        stems.append(('bed', name, t0, n / SR, x, time.time() - tb))
    for s in sfxs:
        name = s.get('name')
        if name not in SFX:
            warn('unknown sfx %r skipped' % name)
            continue
        spec = SFX[name]
        k = occ.get(name, 0)
        occ[name] = k + 1
        tb = time.time()
        x = render_sfx(name, s.get('dur'), k % 3)
        x = pan2(x, float(s.get('pan', 0.0))) * db2a(float(s.get('gain_db', 0.0)))
        start = float(s.get('t', 0.0)) - (spec[5] if s.get('anchor') == 'hit' else 0.0)
        s0 = int(round(start * SR))
        if s0 < 0:
            x = fade(x[:, -s0:], 0.005, 0.0) if x.shape[1] > -s0 else x[:, :0]
            s0 = 0
        if s0 + x.shape[1] > N:
            x = fade(x[:, :max(0, N - s0)], 0.0, 0.01)
        if x.shape[1] == 0 or s0 >= N:
            warn('sfx %r at %.2f s is outside the timeline, skipped' % (name, start))
            continue
        add_at(dry, x, s0)
        add_at(send, x * spec[4], s0)
        stems.append(('sfx', name, start, x.shape[1] / SR, x, time.time() - tb))
    tr = time.time()
    mix = dry + reverb(send)
    t_rev = time.time() - tr
    tm = time.time()
    out, info = master(mix)
    info['t_master'] = time.time() - tm
    info['t_reverb'] = t_rev
    info['t_total'] = time.time() - t_start
    info['duration'] = dur
    return out, info, stems


def level_table(stems, info, file=sys.stdout):
    """per-sound levels as they land in the final mix (master gain applied, before limiting)."""
    g = float(db2a(info.get('gain_db', 0.0)))
    ceil = float(db2a(TP_CEIL_DB))
    print('%-4s %-16s %8s %7s %10s %9s %7s  %s' % ('kind', 'name', 'start_s', 'len_s', 'peak_dBFS',
                                                   'RMS_dBFS', 'synth_s', 'flags'), file=file)
    for kind, name, t0, d, x, el in stems:
        y = x * g
        pk = float(np.abs(y).max())
        r = rms(y)
        flags = []
        if not np.all(np.isfinite(x)):
            flags.append('NaN/inf')
        if r < db2a(-50.0):
            flags.append('SILENT?')
        if pk > ceil:
            flags.append('limited')
        if abs(float(np.mean(y))) > max(1e-4, 0.05 * r):
            flags.append('DC?')
        print('%-4s %-16s %8.2f %7.2f %10.1f %9.1f %7.2f  %s' % (kind, name, t0, d, a2db(pk), a2db(r), el,
                                                               ' '.join(flags)), file=file)


def render_to_file(cues, out_path, table=True):
    out, info, stems = render(cues)
    write_wav(out_path, out)
    if table:
        level_table(stems, info)
    print('\nwrote %s  (%.1f s, 48 kHz stereo 16-bit)' % (out_path, info['duration']))
    print('loudness %.1f LUFS (pre-master %.1f, master gain %+.1f dB), true peak %.2f dBFS, '
          'max limiter GR %.1f dB' % (info['lufs'], info['lufs_in'], info['gain_db'], info['tp_db'], info['gr_db']))
    print('render time %.1f s (reverb %.1f s, master %.1f s)' % (info['t_total'], info['t_reverb'], info['t_master']))
    return info


def demo(out_path):
    beds, sfx, t = [], [], 0.0
    for name in BEDS:
        b = {'name': name, 't0': round(t, 3), 't1': round(t + 6.0, 3), 'gain_db': 0, 'fade_in': 0.3, 'fade_out': 0.5}
        if name == 'party_funk':
            b['muffle'] = [[round(t + 3.0, 3), round(t + 4.5, 3)]]
        if name in ('wind', 'mystery_drone'):
            b['ramp'] = [0.3, 1.0]
        beds.append(b)
        t += 6.5
    pans = (0.0, -0.3, 0.3)
    for i, (name, spec) in enumerate(SFX.items()):
        d = 2.5 if spec[2] else spec[1]
        e = {'name': name, 't': round(t, 3), 'gain_db': 0}
        if spec[2]:
            e['dur'] = d
        if pans[i % 3]:
            e['pan'] = pans[i % 3]
        sfx.append(e)
        t += d + 0.5
    cues = {'duration': round(t + 0.5, 3), 'beds': beds, 'sfx': sfx}
    cue_path = os.path.join(os.path.dirname(os.path.abspath(out_path)), 'demo_cues.json')
    with open(cue_path, 'w') as f:
        json.dump(cues, f, indent=1)
    print('wrote %s' % cue_path)
    return render_to_file(cues, out_path)


def main(argv):
    if len(argv) >= 2 and argv[1] == '--list':
        print('beds: ' + ', '.join(BEDS))
        print('sfx (natural length s; * = uses dur; hit offset for anchor "hit"):')
        for k, v in SFX.items():
            print('  %-16s %5.2f%s  hit %.2f' % (k, v[1], ' *' if v[2] else '  ', v[5]))
        return 0
    if len(argv) == 3 and argv[1] == '--demo':
        demo(argv[2])
        return 0
    if len(argv) == 3 and not argv[1].startswith('--'):
        with open(argv[1]) as f:
            cues = json.load(f)
        render_to_file(cues, argv[2])
        return 0
    print(__doc__)
    print('usage: python3 soundtrack.py cues.json out.wav | --demo out_demo.wav | --list')
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv))
