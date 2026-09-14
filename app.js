const elements = {
  screens: document.querySelectorAll('.screen'),
  setName: document.querySelector('#set-name'),
  wordCount: document.querySelector('#word-count'),
  errorMessage: document.querySelector('#error-message'),
  progressText: document.querySelector('#progress-text'),
  progressBar: document.querySelector('#progress-bar'),
  card: document.querySelector('#card'),
  promptLabel: document.querySelector('#prompt-label'),
  question: document.querySelector('#question'),
  answer: document.querySelector('#answer'),
  reveal: document.querySelector('#reveal-button'),
  grading: document.querySelector('#grading-buttons'),
  correctCount: document.querySelector('#correct-count'),
  wrongCount: document.querySelector('#wrong-count'),
  accuracy: document.querySelector('#accuracy'),
};

const state = { words: [], mode: '', index: 0, correct: 0, wrong: 0 };
const dataSet = new URLSearchParams(location.search).get('set') || new URLSearchParams(location.search).get('data') || 'sangwon-2026-09-14';

function shuffleWords(words) {
  for (let index = words.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [words[index], words[randomIndex]] = [words[randomIndex], words[index]];
  }
}

function showScreen(screenId) {
  elements.screens.forEach((screen) => screen.classList.toggle('hidden', screen.id !== screenId));
}

function parseTsv(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const [english, ...korean] = line.split('\t');
    return { english: english?.trim(), korean: korean.join('\t').trim() };
  }).filter((word) => word.english && word.korean);
}

function startRound(mode) {
  Object.assign(state, { mode, index: 0, correct: 0, wrong: 0 });
  shuffleWords(state.words);
  showScreen('quiz-screen');
  renderQuestion();
}

function renderQuestion() {
  const word = state.words[state.index];
  const englishFirst = state.mode === 'en-ko';
  elements.card.classList.remove('is-flipped');
  elements.grading.classList.add('hidden');
  elements.reveal.classList.remove('hidden');
  elements.promptLabel.textContent = englishFirst ? 'ENGLISH' : '한국어';
  elements.question.textContent = englishFirst ? word.english : word.korean;
  elements.answer.textContent = englishFirst ? word.korean : word.english;
  elements.progressText.textContent = `${state.index + 1} / ${state.words.length}`;
  elements.progressBar.style.width = `${((state.index + 1) / state.words.length) * 100}%`;
}

function revealAnswer() {
  elements.card.classList.add('is-flipped');
  elements.reveal.classList.add('hidden');
  elements.grading.classList.remove('hidden');
}

function grade(isCorrect) {
  state[isCorrect ? 'correct' : 'wrong'] += 1;
  state.index += 1;
  if (state.index < state.words.length) {
    renderQuestion();
    return;
  }
  const accuracy = Math.round((state.correct / state.words.length) * 100);
  elements.correctCount.textContent = state.correct;
  elements.wrongCount.textContent = state.wrong;
  elements.accuracy.textContent = `${accuracy}%`;
  showScreen('result-screen');
}

async function loadWords() {
  elements.setName.textContent = dataSet;
  try {
    const filePath = `data/${encodeURIComponent(dataSet)}.tsv`;
    const response = await fetch(`${filePath}?v=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.words = parseTsv(await response.text());
    if (!state.words.length) throw new Error('유효한 단어가 없습니다.');
    elements.wordCount.textContent = state.words.length;
    showScreen('mode-screen');
  } catch (error) {
    elements.errorMessage.textContent = `data/${dataSet}.tsv 파일을 찾을 수 없거나 형식이 올바르지 않습니다.`;
    showScreen('error-screen');
    console.error('단어장 로드 실패:', error);
  }
}

document.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => startRound(button.dataset.mode)));
elements.reveal.addEventListener('click', revealAnswer);
document.querySelector('#correct-button').addEventListener('click', () => grade(true));
document.querySelector('#wrong-button').addEventListener('click', () => grade(false));
document.querySelector('#restart-button').addEventListener('click', () => showScreen('mode-screen'));

loadWords();
