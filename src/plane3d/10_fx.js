// ---------------------------------------------------------------------
//  효과음: 부품이 흩어질 때(split), 다시 모일 때(join), 장이 넘어갈 때(page). 소리 파일 없이 그 자리에서 만든다
//  종이가 스치는 소리와 나무 조각이 맞물리는 소리로 이루어진다
// ---------------------------------------------------------------------
// ac, out: 소리를 만드는 곳과 보낼 곳 / box: 오르골 (05_music)
const effects = (ac, out, box) => {
  const n = ac.sampleRate, noise = ac.createBuffer(1, n, n), d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  // 바람 섞인 소리: t 에 시작해서 len 초 동안, 높이가 f0 에서 f1 (Hz) 로 옮겨 간다. up 은 커지는 데 걸리는 시간
  const puff = (t, len, f0, f1, v, up = .004, q = 1) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + up); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .9); s.stop(t + len + .02); };
  const knock = (t, f, v) => { box.tone(f, t, .13, v, 'sine', out); box.tone(f * 2.7, t, .05, v * .3, 'sine', out); puff(t, .03, f * 5, f * 4, v * .8); };   // 나무 조각이 맞물리는 소리
  return {
    split(t) { puff(t, .55, 420, 2600, .5, .16, .8); for (let i = 0; i < 7; i++) knock(t + .06 + i * .055 + Math.random() * .015, 520 + i * 70, .12); },
    join(t) { for (let i = 0; i < 5; i++) knock(t + .3 * (1 - (1 - i / 5) ** 1.6), 760 - i * 60, .06 + i * .012); knock(t + .34, 210, .3); },
    page(t) { puff(t, .2, 2600, 1300, .42, .05, .7); puff(t + .13, .16, 1500, 3000, .26, .03, .7); },
  };
};
