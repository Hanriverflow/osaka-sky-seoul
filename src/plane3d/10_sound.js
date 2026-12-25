// ---------------------------------------------------------------------
//  소리: 오르골(05_music)과 효과음(10_fx). 처음에는 꺼져 있고, 오른쪽 위의 단추로 켠다
// ---------------------------------------------------------------------
const sound = (() => {
  const SAVE = 'osaka-plane-sound', btn = $('snd'); let ac, master, fx, on = false, apart = false, lastPage = -1; const played = []; try { on = localStorage.getItem(SAVE) === 'on'; } catch { /* 저장소 사용 불가 */ }
  function start() {
    if (ac) { ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = on ? .9 : 0; master.connect(ac.createDynamicsCompressor()).connect(ac.destination);
    const back = ac.createGain(); back.gain.value = .55; back.connect(master);      // 글을 읽는 페이지라서 음악은 비행 페이지보다 작게
    const box = orgel(ac, back), out = ac.createGain(); out.connect(master); fx = effects(ac, out, box); box.play(.3);
  }
  const play = k => { if (on && ac?.state === 'running' && !document.hidden) { played.push(k); fx[k](ac.currentTime + .01); } };
  const show = () => { btn.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기'); btn.title = on ? '소리 끄기' : '소리 켜기'; btn.classList.toggle('off', !on); }; show();
  btn.onclick = () => { on = !on; try { localStorage.setItem(SAVE, on ? 'on' : 'off'); } catch { /* 저장소 사용 불가 */ } show(); if (on) start(); if (ac) master.gain.setTargetAtTime(on ? .9 : 0, ac.currentTime, .1); };
  // 지난번에 켜 두었으면 처음 누르거나 글쇠를 칠 때 튼다. 브라우저는 그 전에는 소리를 내지 못하게 막는다
  const wake = e => { if (e.target.closest?.('#snd')) return; if (on) start(); if (!on || ac?.state === 'running') for (const t of WAKE) removeEventListener(t, wake, true); }, WAKE = ['pointerup', 'keydown']; for (const t of WAKE) addEventListener(t, wake, true);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : on && ac.resume(); });
  return {
    // 흩어진 정도(0~1)를 매 순간 알려 준다. 떨어지기 시작할 때와 다 모였을 때 한 번씩 소리가 난다
    explode(x) { if (!apart && x > .06) { apart = true; play('split'); } else if (apart && x < .02) { apart = false; play('join'); } },
    // 장이 바뀔 때. 처음 세 장 사이에서는 흩어지고 모이는 소리가 나므로 내지 않고, 여러 장을 한꺼번에 건너뛸 때는 한 번만 낸다
    page(from, to) { if (from < 0 || Math.max(from, to) < 3) return; const now = performance.now(), again = now - lastPage < 450; lastPage = now; if (!again) play('page'); },
    played, get on() { return on; },   // played: 이제까지 낸 효과음 (시험에서 본다)
    get ctx() { return ac; },
  };
})();
