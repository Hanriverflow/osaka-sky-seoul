// ---------------------------------------------------------------------
//  음악: 직접 만든 오르골 왈츠 (WebAudio). 두 페이지가 함께 쓴다
// ---------------------------------------------------------------------
// ac: 소리를 만드는 곳(AudioContext) / to: 소리를 보낼 곳. play(초) 를 부르면 그만큼 뒤부터 되풀이해서 연주한다. tone 으로 음을 따로 낼 수도 있고, hz 는 음 번호를 Hz 로 바꾼다 (69 가 440Hz 라)
const orgel = (ac, to) => {
  let next = 0, step = 0, timer = 0; const hz = m => 440 * 2 ** ((m - 69) / 12);
  const CH = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61], [50, 57, 62, 66], [42, 49, 54, 57], [43, 50, 55, 59], [45, 52, 57, 61], [47, 54, 59, 62], [42, 49, 54, 57], [43, 50, 55, 62], [50, 57, 62, 66], [40, 47, 52, 55], [45, 52, 57, 61], [50, 57, 62, 66], [50, 57, 62, 66]];
  const ME = [[78, 0, 81], [86, 85, 83], [83, 0, 79], [81, 0, 76], [78, 0, 74], [81, 0, 85], [83, 81, 79], [76, 0, 0], [78, 0, 83], [85, 0, 81], [83, 0, 86], [81, 0, 78], [79, 78, 76], [81, 0, 73], [74, 0, 0], [0, 0, 0]], B = 60 / 88;
  const mus = ac.createGain(); mus.gain.value = .9; mus.connect(to);
  const tone = (f, t, d, v, type = 'sine', out = mus) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); };
  const bell = (m, t, v) => { const f = hz(m); tone(f, t, 2.6, v); tone(f * 2.004, t, 1.2, v * .32); tone(f * 5.41, t, .28, v * .12); };
  const pad = (c, t) => { for (const m of c.slice(1)) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(m) * (1 + (Math.random() - .5) * .003); l.type = 'lowpass'; l.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + .9); g.gain.linearRampToValueAtTime(0, t + B * 3 + 1.1); o.connect(l).connect(g).connect(mus); o.start(t); o.stop(t + B * 3 + 1.2); } };
  function plan() { while (next < ac.currentTime + .4) { const bar = Math.floor(step / 3) % 16, bt = step % 3, rep = Math.floor(step / 48) % 2; if (!bt) { pad(CH[bar], next); tone(hz(CH[bar][0]), next, 1.9, .06); } else tone(hz(CH[bar][bt + 1]), next, 1.1, .028, 'triangle'); const m = ME[bar][bt]; if (m) bell(m, next + Math.random() * .012, .085); if (rep && bt === 2 && m === 0) bell(CH[bar][3] + 24, next, .03); step++; next += B; } }
  const wet = ac.createConvolver(); const n = ac.sampleRate * 3, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; } wet.buffer = ir; const wg = ac.createGain(); wg.gain.value = .34; mus.connect(wet).connect(wg).connect(to);
  return { hz, tone, play(wait) { if (timer) return; next = ac.currentTime + wait; timer = setInterval(() => ac.state === 'running' && !document.hidden && (next < ac.currentTime && (next = ac.currentTime + .1), plan()), 120); } };
};
