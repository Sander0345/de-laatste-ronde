// De Laatste Ronde · original music and stings. All timings run on the audio clock.
let ctx, output, noise, brass;
const voices = new Set();
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function unlockAudio() {
  if (typeof window === "undefined") return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!ctx || ctx.state === "closed") {
      ctx = new Audio();
      output = ctx.createDynamicsCompressor();
      output.threshold.value = -13;
      output.knee.value = 6;
      output.ratio.value = 5;
      output.attack.value = 0.003;
      output.release.value = 0.13;
      output.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.5), ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const partials = [0, 1, .77, .59, .54, .38, .31, .19, .14, .09, .04];
      brass = ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

export function stopAudio() {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const v of voices) {
    if (v.stopped) continue;
    v.stopped = true;
    v.bus.gain.setTargetAtTime(0, now, .009);
    for (const src of v.sources) {
      try { src.stop(now + .045); } catch { /* already ended */ }
    }
  }
}

export function playCue(name) {
  if (!ctx || ctx.state === "closed") return;
  if (["intro", "interlude", "final", "stop"].includes(name)) stopAudio();
  const t0 = ctx.currentTime + .024;
  const bus = ctx.createGain();
  bus.gain.value = .64;
  bus.connect(output);
  const v = { bus, sources: new Set(), stopped: false };

  function trigger(src, t, len, level, attack, sustain, filter) {
    const env = ctx.createGain();
    const a = env.gain;
    a.setValueAtTime(0, t);
    a.linearRampToValueAtTime(level, t + attack);
    if (sustain > attack) a.linearRampToValueAtTime(level * .77, t + sustain);
    a.exponentialRampToValueAtTime(.00005, t + len);
    if (filter) { src.connect(filter); filter.connect(env); }
    else src.connect(env);
    env.connect(bus);
    v.sources.add(src);
    src.onended = () => {
      src.disconnect();
      if (filter) filter.disconnect();
      env.disconnect();
      v.sources.delete(src);
      if (!v.sources.size) { bus.disconnect(); voices.delete(v); }
    };
    src.start(t);
    src.stop(t + len + .005);
  }

  function tone(t, note, len, level, type = "sine", from = note, hold = 0) {
    const osc = ctx.createOscillator();
    if (type === "horn") osc.setPeriodicWave(brass);
    else osc.type = type;
    osc.frequency.setValueAtTime(hz(from), t);
    if (note !== from) osc.frequency.exponentialRampToValueAtTime(hz(note), t + Math.min(.055, len * .5));
    trigger(osc, t, len, level, type === "horn" ? .018 : .004, hold);
  }

  function hiss(t, frequency, len, level, type = "highpass") {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    src.buffer = noise;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = .58;
    trigger(src, t, len, level, .002, 0, filter);
  }

  // Syncopated Bb blues. The lead horn takes a small scoop into accented notes.
  const beat = 60 / 124;
  const at = b => t0 + beat * b;
  function hit(b, notes, length = .29, power = 1) {
    const t = at(b), d = length * beat;
    notes.forEach((n, i) => {
      const start = t + i * .006;
      tone(start, n, d + .102, (i ? .071 : .128) * power, "horn", n - (i ? .24 : .74), d * .87);
    });
    tone(t + .012, notes[0] - 12.06, d + .13, .057 * power, "triangle", notes[0] - 13, d * .9);
  }
  function kick(b) { tone(at(b), 32, .235, .345, "sine", 51); }
  function snare(b) {
    tone(at(b), 54, .135, .111, "triangle", 59);
    hiss(at(b), 2750, .224, .155, "bandpass");
  }
  function bass(b, n, d = .66) {
    tone(at(b), n, beat * d + .09, .198, "triangle", n + .32, beat * d * .69);
  }
  function chime(t, n, level = .15) {
    tone(t, n, .435, level, "sine", n + .3);
    tone(t, n + 12.04, .22, level * .33);
  }
  const home = [74, 70, 65], high = [77, 74, 68], six = [79, 74, 70];
  const end = [82, 77, 74, 67];
  function groove(b, root) {
    [0, 1.52, 2.75].forEach(i => kick(b + i));
    [1, 3].forEach(i => snare(b + i));
    for (let i = 0; i < 8; i++) {
      hiss(at(b + i / 2 + (i % 2) * .035), 7100, i === 7 ? .238 : .082, i % 2 ? .066 : .035);
    }
    bass(b, root, .89);
    bass(b + 1.52, root + 12, .29);
    bass(b + 2, root + 7, .44);
    bass(b + 2.75, root + 10, .45);
    bass(b + 3.53, root + 12, .27);
    // Muted offbeat electric keys
    for (const off of [.53, 2.53]) {
      for (const k of [28, 34, 38]) tone(at(b + off), root + k, .149, .048, "triangle");
    }
  }
  function hook(b) {
    hit(b, home, .45); hit(b + .77, high);
    hit(b + 1.53, six, .75);
    hit(b + 2.53, high, .23); hit(b + 3, home, .26);
    hit(b + 3.53, [72, 68, 65], .25);
  }
  function turnaround(b) {
    hit(b, [72, 69, 63], .63); hit(b + 1, [75, 69, 65], .25);
    hit(b + 1.53, [77, 72, 69], .48);
    hit(b + 2.53, [81, 75, 72], .27); hit(b + 3, [77, 72, 69], .29);
    snare(b + 3.52); snare(b + 3.77);
  }
  function finish(b) {
    kick(b); bass(b, 34, .57); hit(b, home, .37);
    hit(b + .53, high, .32);
    kick(b + 1); bass(b + 1, 34, 2.18);
    hiss(at(b + 1), 5600, 1.22, .152);
    hit(b + 1, end, 2.19, 1.15);
    [70, 74, 77, 82, 86].forEach((n,i) => chime(at(b + 1.54 + i * .24), n, .087));
  }

  switch (name) {
    case "intro":
      groove(0, 34); hook(0);
      groove(4, 39);
      hit(4, [70, 67, 63], .78); hit(5.52, [73, 70, 67]);
      hit(6, [75, 70, 67], .9); hit(7.52, [77, 73, 67], .23);
      groove(8, 34); hook(8);
      groove(12, 41); turnaround(12); finish(16);
      break;
    case "interlude":
      groove(0, 34); hook(0);
      groove(4, 41); turnaround(4); finish(8);
      break;
    case "final":
      groove(0, 34); hook(0);
      groove(4, 39);
      [70, 72, 73, 75, 77, 79, 82, 84].forEach((n,i) => chime(at(4 + i * .5), n));
      hit(4, [75, 70, 67], 1.25); hit(6, [79, 75, 70], 1.43);
      groove(8, 41); turnaround(8); finish(12);
      break;
    case "join":
      [70, 77, 82].forEach((n,i) => chime(t0 + i * .087, n, .12));
      break;
    case "tick":
      tone(t0, 81, .08, .1, "sine", 90); hiss(t0, 4500, .054, .05);
      break;
    case "reveal":
      kick(0); hit(0, high, .19); snare(.51); hit(.51, six, .21);
      kick(1); hit(1, end, .82); bass(1, 34, .91); chime(at(1.45), 86, .09);
      break;
    case "answer":
      tone(t0, 76, .115, .145, "sine", 67); chime(t0 + .086, 82, .092);
      break;
    case "start":
      kick(0); bass(0, 34); hit(0, home, .23, .83); hit(.5, high, .5, .82);
      break;
    case "stop":
      hit(0, [65, 62, 58], .17, .85); hit(.43, [58, 53, 50], .56, .87); kick(.43);
      break;
    default: bus.disconnect(); return;
  }
  voices.add(v);
}
