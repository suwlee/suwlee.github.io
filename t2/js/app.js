import { buildCatalog, choices, deal } from './deck.js?v=2';

const $ = selector => document.querySelector(selector);
// JSON에 수식이나 꺾쇠가 들어가더라도 문항 내용은 HTML이 아닌 텍스트로 표시한다.
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

async function readJson(url) {
  // 앱을 갱신할 때 핵심 문항 표시가 없는 이전 JSON 캐시를 쓰지 않는다.
  url.search = new URL(import.meta.url).search;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.pathname.split('/').pop()} · HTTP ${response.status}`);
  return response.json();
}

async function load() {
  $('#retry').hidden = true;
  $('#boot-title').textContent = '카드를 준비하고 있어요…';
  $('#boot-message').textContent = '단원별 문항을 불러오는 중이에요.';
  try {
    const indexUrl = new URL('../data/units.json', import.meta.url);
    const index = await readJson(indexUrl);
    // Promise.all은 각 파일의 도착 순서와 무관하게 교재 차례를 보존한다.
    const chapters = await Promise.all(index.map(async c => ({
      ...c, topics: await Promise.all(c.topics.map(path => readJson(new URL(path, indexUrl))))
    })));
    mount(buildCatalog(chapters));
    $('#boot').hidden = true;
    $('#setup').hidden = false;
  } catch (error) {
    console.error('문항 불러오기 실패:', error);
    $('#boot-title').textContent = '카드를 불러오지 못했어요.';
    $('#boot-message').textContent = `연결과 단원 파일을 확인한 뒤 다시 시도해 주세요. (${error.message})`;
    $('#retry').hidden = false;
  }
}

function mount({ chapters, topics, cards, coreCards }) {
  const selected = new Set(topics.keys());
  const storageKey = 'sahoe-hanjang.social-1-2.v1';
  let canStore = true;
  let round = null;
  const history = loadHistory();

  function loadHistory() {
    const clean = Object.create(null);
    let raw;
    try { raw = localStorage.getItem(storageKey); } catch { canStore = false; return clean; }
    try {
      const saved = JSON.parse(raw);
      for (const { id } of cards) {
        const r = saved?.[id];
        if (r && [r.o, r.x].every(v => Number.isSafeInteger(v) && v >= 0) && Number.isSafeInteger(r.o + r.x)) clean[id] = { o: r.o, x: r.x };
      }
    } catch { /* 훼손된 데이터는 무시하고 새 기록부터 저장한다. */ }
    return clean;
  }
  function storageNote() {
    $('#storage-note').textContent = canStore ? 'O/X 기록은 이 브라우저에 저장돼요. 범위를 바꿔도 기록은 남아요.' : '브라우저 저장소를 사용할 수 없어 현재 탭에서만 기록을 유지해요.';
  }
  function saveHistory() {
    try { localStorage.setItem(storageKey, JSON.stringify(history)); canStore = true; } catch { canStore = false; }
    storageNote();
  }
  function scopePool() { return cards.filter(q => selected.has(q.page)); }
  function seenCount(pool) { return pool.filter(q => history[q.id] && history[q.id].o + history[q.id].x > 0).length; }
  function setSize(n) {
    const value = $('input[name=size]:checked').value;
    return value === 'all' ? n : Math.min(n, Number(value));
  }
  function checkState(input, on, total) { input.checked = on === total; input.indeterminate = on > 0 && on < total; }
  function meter(selector, value, max) { const el = $(selector); el.max = Math.max(1, max); el.value = value; }
  function buildScope() {
    $('#units').innerHTML = chapters.map((c, i) => `<article class="unit"><h3><label class="unit-label"><span class="roman">${esc(c.no)}</span>${esc(c.name)}<input type="checkbox" data-unit="${i}"></label></h3>${c.topics.map(t => `<label class="topic-label"><input type="checkbox" data-page="${t.page}"><span>${esc(t.title)}</span><small>${t.page}쪽</small></label>`).join('')}</article>`).join('');
  }
  function updateScope() {
    checkState($('#all-topics'), selected.size, topics.size);
    chapters.forEach((c, i) => checkState($(`[data-unit="${i}"]`), c.topics.filter(t => selected.has(t.page)).length, c.topics.length));
    document.querySelectorAll('[data-page]').forEach(el => { el.checked = selected.has(Number(el.dataset.page)); });
    const pool = scopePool(), seen = seenCount(pool), size = setSize(pool.length);
    $('#scope-count').textContent = `${selected.size} / ${topics.size} 소단원 선택`;
    $('#seen').textContent = seen;
    $('#available').textContent = pool.length;
    meter('#scope-progress', seen, pool.length);
    document.querySelectorAll('[data-start]').forEach(btn => { btn.disabled = !size; btn.textContent = size ? `${size}문제 시작하기` : '선택한 단원이 없어요'; });
    $('#set-hint').textContent = size ? '덜 풀었거나 오답률이 높은 카드가 뽑힐 가능성이 커요. 한 세트 안에서는 중복되지 않아요.' : '공부할 단원을 하나 이상 선택해 주세요.';
  }
  $('#scope').addEventListener('change', ({ target }) => {
    let pages;
    if (target.id === 'all-topics') pages = topics.keys();
    else if (target.hasAttribute('data-unit')) pages = chapters[Number(target.dataset.unit)].topics.map(t => t.page);
    else if (target.hasAttribute('data-page')) pages = [Number(target.dataset.page)];
    else return;
    for (const page of pages) { if (target.checked) selected.add(page); else selected.delete(page); }
    updateScope();
  });
  $('#sizes').addEventListener('change', updateScope);

  function view(id) { for (const screen of ['setup', 'quiz', 'result']) $(`#${screen}`).hidden = screen !== id; }
  function focusOn(selector, toTop = false) { $(selector).focus({ preventScroll:true }); if (toTop) window.scrollTo(0, 0); }
  function coverage() {
    const { isCore, pool } = round;
    return `${isCore ? '핵심 테스트' : '선택 범위'} 누적 · ${pool.length}문제 중 ${seenCount(pool)}문제를 풀었어요.`;
  }
  function start(isCore) {
    const pool = isCore ? coreCards : scopePool();
    if (!pool.length) return;
    const size = isCore ? pool.length : setSize(pool.length);
    round = { isCore, pool, hand: deal(pool, size, history), done: 0, correct: 0, flipped: false };
    $('#round-name').textContent = isCore ? '핵심 테스트' : '이번 세트';
    view('quiz');
    showCard();
  }
  function home() {
    round = null;
    $('#stage').replaceChildren();
    updateScope();
    view('setup');
    focusOn('#setup-title', true);
  }
  function showCard() {
    const q = round.hand[round.done];
    const { chapter, topic } = topics.get(q.page);
    const options = choices(q);
    const ref = `카드 ${round.done + 1} · ${q.page}쪽`;
    const numbered = options.length ? `${options.indexOf(q.answer) + 1}번 · ` : '';
    round.options = options;
    round.flipped = false;
    $('#round-count').textContent = `${round.done} / ${round.hand.length}문제`;
    meter('#round-progress', round.done, round.hand.length);
    $('#trail').textContent = `${chapter.no}. ${chapter.name} › ${topic.title}`;
    $('#quiz-scope').textContent = coverage();
    $('#stage').innerHTML = `<div class="rotator">
      <article class="face front ${options.length ? '' : 'short'}" aria-label="문제 면">
        <div class="card-meta"><span class="tag">${options.length ? '오지선다형' : '단답형'}</span><span>${ref}</span></div>
        <h2 class="question" tabindex="-1">${esc(q.prompt)}</h2>
        ${options.length ? `<div class="options">${options.map((text, i) => `<button type="button" class="option" data-choice="${i}"><b>${i + 1}</b> ${esc(text)}</button>`).join('')}</div>` : ''}
        <button type="button" data-turn class="face-action"><span>${options.length ? '보기나 카드를 눌러 정답 확인' : '답을 떠올린 뒤 카드를 눌러 확인'}</span><span class="turn" aria-hidden="true">↻</span></button>
      </article>
      <article class="face back" aria-label="정답 면" inert aria-hidden="true">
        <div class="card-meta"><span class="tag">정답</span><span>${ref}</span></div>
        <h2 class="answer" tabindex="-1"><span class="sr-only">정답: </span>${numbered}${esc(q.answer)}</h2>
        <p class="explanation">${esc(q.note)}</p><p class="picked" hidden></p>
        <p class="grade-prompt">내 답은 어땠나요? 기록하면 다음으로 넘어가요.</p>
        <div class="grade-row"><button type="button" class="btn grade primary" data-mark="o">O · 맞혔어요</button><button type="button" class="btn grade again" data-mark="x">X · 다시 볼래요</button></div>
        <button type="button" data-turn class="face-action"><span>문제 다시 보기</span><span class="turn" aria-hidden="true">↻</span></button>
      </article></div>`;
    focusOn('.question', true);
  }
  function turn(choice) {
    const showBack = !round.flipped;
    if (showBack) {
      $('.picked').hidden = choice === undefined;
      if (choice !== undefined) $('.picked').textContent = `내가 고른 보기: ${choice + 1}번 · ${round.options[choice]}`;
    }
    round.flipped = showBack;
    $('.rotator').classList.toggle('flipped', showBack);
    const visible = showBack ? '.back' : '.front', hidden = showBack ? '.front' : '.back';
    $(visible).inert = false;
    $(visible).removeAttribute('aria-hidden');
    focusOn(showBack ? '.answer' : '.question');
    $(hidden).inert = true;
    $(hidden).setAttribute('aria-hidden', 'true');
  }
  function grade(mark) {
    if (!round?.flipped || (mark !== 'o' && mark !== 'x')) return;
    round.flipped = false;
    const { id } = round.hand[round.done];
    const record = history[id] ??= { o: 0, x: 0 };
    record[mark]++;
    saveHistory();
    round.done++;
    if (mark === 'o') round.correct++;
    if (round.done < round.hand.length) { showCard(); return; }
    $('#result-title').textContent = round.isCore ? '핵심 테스트 완료!' : '세트 완료!';
    $('#next-set').textContent = round.isCore ? '핵심 테스트 다시 풀기 →' : '같은 범위로 다음 세트 →';
    $('#result-count').textContent = `${round.hand.length}문제 중 ${round.done}문제를 풀었어요.`;
    $('#result-o').textContent = round.correct;
    $('#result-x').textContent = round.done - round.correct;
    $('#result-scope').textContent = round.isCore ? '다시 풀면 같은 20문제가 다른 순서로 나와요.' : coverage();
    view('result');
    focusOn('#result-title', true);
  }
  $('#stage').addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn || !round || btn.closest('[inert]')) return;
    if (btn.hasAttribute('data-mark')) grade(btn.dataset.mark);
    else if (btn.hasAttribute('data-turn')) turn();
    else if (btn.hasAttribute('data-choice')) turn(Number(btn.dataset.choice));
  });
  document.querySelectorAll('[data-start]').forEach(b => b.addEventListener('click', () => start(false)));
  $('#core-start').addEventListener('click', () => start(true));
  $('#next-set').addEventListener('click', () => start(round.isCore));
  document.querySelectorAll('[data-home]').forEach(b => b.addEventListener('click', home));
  buildScope(); updateScope(); storageNote();
}

$('#retry').addEventListener('click', load);
load();
