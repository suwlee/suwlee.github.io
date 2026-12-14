// 화면이나 저장소에 의존하지 않는 문항 검사·출제 로직.
export function buildCatalog(chapters) {
  const topics = new Map(), cards = [], ids = new Set();
  const nonempty = value => typeof value === 'string' && value.trim().length > 0;
  if (!Array.isArray(chapters) || !chapters.length) throw new Error('대단원이 없어요.');
  for (const chapter of chapters) {
    if (!nonempty(chapter.no) || !nonempty(chapter.name) || !chapter.topics?.length) throw new Error('대단원 목록을 확인해 주세요.');
    for (const topic of chapter.topics) {
      const { page, title } = topic;
      if (!Number.isInteger(page) || page < 1 || topics.has(page) || !nonempty(title) || !Array.isArray(topic.cards) || !topic.cards.length) throw new Error(`${page}쪽 소단원 정보를 확인해 주세요.`);
      topics.set(page, { chapter, topic });
      for (const q of topic.cards) {
        if (![q.id, q.prompt, q.answer, q.note].every(nonempty) || ids.has(q.id)) throw new Error(`${page}쪽 문항의 키·질문·정답·해설을 확인해 주세요.`);
        const distractors = q.distractors ?? [];
        if (!Array.isArray(distractors) || (distractors.length && (distractors.length !== 4 || !distractors.every(nonempty) || new Set([q.answer, ...distractors]).size !== 5))) throw new Error(`${q.id}의 오지선다 보기를 확인해 주세요.`);
        ids.add(q.id);
        cards.push({ ...q, page, distractors });
      }
    }
  }
  return { chapters, topics, cards, coreCards: cards.filter(q => q.core === true) };
}

export function weight({ o = 0, x = 0 } = {}) {
  const tries = o + x;
  return 1 + 4 / Math.sqrt(1 + tries) + 4 * (tries ? x / tries : 0.5);
}

// 가중치에 비례해 한 장씩 뽑고 후보에서 제외한다. 모든 카드에 0보다 큰 기회가 있다.
export function deal(pool, size, history, random = Math.random) {
  const bag = pool.map(card => ({ card, w: weight(history[card.id]) }));
  const hand = [];
  while (bag.length && hand.length < size) {
    let ticket = random() * bag.reduce((sum, item) => sum + item.w, 0);
    let i = 0;
    while (i < bag.length - 1 && ticket >= bag[i].w) ticket -= bag[i++].w;
    hand.push(bag.splice(i, 1)[0].card);
  }
  return hand;
}

// 한 번 보여 줄 때 한 번만 섞는다. 같은 카드의 앞·뒷면은 같은 번호를 사용한다.
export function choices(card, random = Math.random) {
  if (!card.distractors.length) return [];
  const options = [card.answer, ...card.distractors];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}
