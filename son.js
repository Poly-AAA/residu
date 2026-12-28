// Son
import { partage } from './base.js';

export function son(G) {
  partage(G, {
    get ac() {
      return ac;
    },
    set ac(v) {
      ac = v;
    },
    get master() {
      return master;
    },
    set master(v) {
      master = v;
    },
    get audio() {
      return audio;
    },
    get snd() {
      return snd;
    },
    get ton() {
      return ton;
    },
  });
  let ac, master, nb;
  function audio() {
    if (ac) return ac.resume();
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const w = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      l = ac.createOscillator(),
      lg = ac.createGain();
    w.buffer = nb;
    w.loop = true;
    f.type = 'bandpass';
    f.frequency.value = 320;
    f.Q.value = 0.7;
    g.gain.value = 0.1;
    l.frequency.value = 0.13;
    lg.gain.value = 170;
    l.connect(lg).connect(f.frequency);
    w.connect(f).connect(g).connect(master);
    w.start();
    l.start();
  }
  function snd(fq, q, dur, vol, type = 'lowpass', to = fq * 0.3) {
    if (!ac) return;
    const t = ac.currentTime,
      s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = nb;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(fq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random());
    s.stop(t + dur);
  }
  function ton(a, b, dur, vol, type = 'square') {
    if (!ac) return;
    const t = ac.currentTime,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur);
  }
}
