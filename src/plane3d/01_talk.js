// ---------------------------------------------------------------------
//  말투: 아이용과 어른용. 그림과 계산은 같고 글과 보여 주는 수치만 다르다
//  주소의 ?for=adult / ?for=kids 를 먼저 따르고, 없으면 지난번에 고른 것, 그것도 없으면 아이용이다. 정하는 일은 shell.html 의 첫 스크립트가 한다 (글이 바뀌며 번쩍이지 않게)
//  화면 틀의 글은 shell.html 에 둘 다 적혀 있고 (.k 아이용, .g 어른용) 여기서 쓰지 않는 쪽을 지운다. 장면의 글은 tell(아이용, 어른용) 으로 고른다
// ---------------------------------------------------------------------
const GROWN = document.documentElement.classList.contains('grown'), tell = (kid, adult) => GROWN ? adult : kid;
for (const e of document.querySelectorAll(GROWN ? '.k' : '.g')) e.remove();
for (const e of document.querySelectorAll('[data-g]')) if (GROWN) e.setAttribute('aria-label', e.dataset.g);
if (GROWN) document.title = document.title.replace('비행기는 어떻게 날까?', '비행기가 나는 원리');
// 어른용 조작판에만 있는 수치. 자리가 없으면(아이용) 아무 일도 하지 않는다
const fact = id => { const el = $(id); let was; return t => { if (el && t !== was) el.textContent = was = t; }; };
// 말투를 바꾸면 페이지를 다시 연다. 보던 자리는 그대로 둔다 (11_story 가 되돌린다)
for (const b of document.querySelectorAll('#talk button')) {
  b.setAttribute('aria-pressed', (b.dataset.for === 'adult') === GROWN);
  b.onclick = () => {
    if ((b.dataset.for === 'adult') === GROWN) return; try { localStorage.setItem('osaka-plane-talk', b.dataset.for); sessionStorage.setItem('osaka-plane-at', scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); } catch { /* 저장소 사용 불가. 주소만으로도 말투는 바뀐다 */ }
    const u = new URL(location.href); u.searchParams.set('for', b.dataset.for); location.replace(u);
  };
}
