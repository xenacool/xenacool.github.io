import { MANIFEST_URL, parseShowcaseNames, frameSource } from './showcases.js';
import {
  ALL_LIBS,
  EXAMPLES_MANIFEST_URL,
  countByLibrary,
  exampleFrameUrl,
  filterExamples,
  libraryLabel,
  parseExamplesManifest,
} from './examples_browser.js';
import { createSingleRunner } from '../book_demos/single_runner.js';
import { bindScaledFrame } from '../scaled_stage.js';

const SHOWCASE_SELECTOR = '[data-showcase]';
const STAGE_SELECTOR = '.showcase__stage';
const BUTTON_LABEL = 'Run';

async function loadBuiltShowcases() {
  const response = await fetch(MANIFEST_URL);
  if (!response.ok) {
    throw new Error(`${MANIFEST_URL} returned HTTP ${response.status}`);
  }
  return parseShowcaseNames(await response.json());
}

function addRunButton(article) {
  const name = article.dataset.showcase;
  const stage = article.querySelector(STAGE_SELECTOR);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'showcase__run';
  button.textContent = `${BUTTON_LABEL} ${name}`;
  button.addEventListener('click', () => {
    window.location.href = frameSource(name);
  });
  stage.replaceWith(button);
}

async function addShowcaseButtons() {
  let built;
  try {
    built = await loadBuiltShowcases();
  } catch (error) {
    console.warn(`Gallery showcases cannot run: ${error.message}`);
    return;
  }
  for (const article of document.querySelectorAll(SHOWCASE_SELECTOR)) {
    if (built.has(article.dataset.showcase)) {
      addRunButton(article);
    }
  }
}

async function loadExamplesManifest() {
  const response = await fetch(EXAMPLES_MANIFEST_URL);
  if (!response.ok) {
    throw new Error(`${EXAMPLES_MANIFEST_URL} returned HTTP ${response.status}`);
  }
  return parseExamplesManifest(await response.json());
}

async function initExamplesBrowser() {
  const browser = document.getElementById('examples-browser');
  if (!browser) {
    return;
  }

  const grid = document.getElementById('examples-grid');
  const status = document.getElementById('examples-status');
  const searchInput = document.getElementById('examples-search');
  const filterButtons = Array.from(browser.querySelectorAll('.examples-filter'));

  const player = document.getElementById('examples-player');
  const playerStage = document.getElementById('examples-player-stage');
  const playerTitle = document.getElementById('examples-player-title');
  const playerBadge = document.getElementById('examples-player-badge');
  const playerOpen = document.getElementById('examples-player-open');
  const playerSource = document.getElementById('examples-player-source');
  const playerStop = document.getElementById('examples-player-stop');
  const playerStatus = document.getElementById('examples-player-status');

  let examples;
  try {
    examples = await loadExamplesManifest();
  } catch (error) {
    console.warn(`Interactive examples unavailable: ${error.message}`);
    status.textContent = 'Interactive examples manifest is not built yet.';
    return;
  }

  const counts = countByLibrary(examples);
  for (const badge of browser.querySelectorAll('[data-count]')) {
    const key = badge.dataset.count;
    badge.textContent = `(${counts[key] ?? 0})`;
  }

  const runner = createSingleRunner();
  let activeLib = ALL_LIBS;
  let query = '';
  let runningName = null;

  function updateRunningHighlights() {
    for (const card of grid.querySelectorAll('.example-card')) {
      const isRunning = card.dataset.example === runningName;
      card.classList.toggle('is-running', isRunning);
      const runBtn = card.querySelector('.example-card__run');
      if (runBtn) {
        runBtn.textContent = isRunning ? 'Running' : 'Run';
      }
    }
  }

  let detachResize = null;

  const playerWidget = {
    showFrame(src) {
      if (detachResize) {
        detachResize();
        detachResize = null;
      }
      const frame = document.createElement('iframe');
      frame.className = 'examples-player__frame';
      frame.src = src;
      frame.title = `${playerTitle.textContent} live demo`;
      frame.allow = 'fullscreen';
      frame.addEventListener('load', () => {
        playerStatus.textContent = `${playerTitle.textContent} is running.`;
      });
      playerStage.replaceChildren(frame);
      player.hidden = false;
      detachResize = bindScaledFrame(playerStage, frame);
    },
    showPlaceholder() {
      if (detachResize) {
        detachResize();
        detachResize = null;
      }
      playerStage.replaceChildren();
      playerStatus.textContent = '';
      player.hidden = true;
      runningName = null;
      updateRunningHighlights();
    },
  };

  function runExample(example) {
    const src = exampleFrameUrl(example.name);
    runningName = example.name;
    playerTitle.textContent = example.title;
    playerBadge.textContent = libraryLabel(example.lib);
    playerBadge.dataset.lib = example.lib;
    playerOpen.href = src;
    playerSource.href = example.source;
    playerStatus.textContent = `Loading ${example.title}...`;
    runner.run(playerWidget, src);
    updateRunningHighlights();
    player.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  playerStop.addEventListener('click', () => {
    runner.stop();
  });

  function renderGrid() {
    const matches = filterExamples(examples, { lib: activeLib, query });
    grid.replaceChildren();

    if (matches.length === 0) {
      status.textContent = 'No examples match that filter.';
      return;
    }

    status.textContent =
      matches.length === examples.length
        ? `Showing all ${matches.length} examples.`
        : `Showing ${matches.length} of ${examples.length} examples.`;

    const fragment = document.createDocumentFragment();
    for (const example of matches) {
      const card = document.createElement('article');
      card.className = 'example-card';
      card.dataset.example = example.name;
      if (example.name === runningName) {
        card.classList.add('is-running');
      }

      const top = document.createElement('div');
      top.className = 'example-card__top';

      const badge = document.createElement('span');
      badge.className = 'example-card__badge';
      badge.dataset.lib = example.lib;
      badge.textContent = libraryLabel(example.lib);

      const codeName = document.createElement('code');
      codeName.className = 'example-card__id';
      codeName.textContent = example.name;

      top.append(badge, codeName);

      const title = document.createElement('h3');
      title.className = 'example-card__title';
      title.textContent = example.title;

      const actions = document.createElement('div');
      actions.className = 'example-card__actions';

      const runBtn = document.createElement('button');
      runBtn.type = 'button';
      runBtn.className = 'example-card__run';
      runBtn.textContent = example.name === runningName ? 'Running' : 'Run';
      runBtn.addEventListener('click', () => runExample(example));

      const sourceLink = document.createElement('a');
      sourceLink.className = 'example-card__source';
      sourceLink.href = example.source;
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener noreferrer';
      sourceLink.textContent = 'Source';

      actions.append(runBtn, sourceLink);
      card.append(top, title, actions);
      fragment.append(card);
    }
    grid.append(fragment);
  }

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      activeLib = btn.dataset.lib;
      for (const other of filterButtons) {
        const selected = other === btn;
        other.classList.toggle('is-active', selected);
        other.setAttribute('aria-pressed', String(selected));
      }
      renderGrid();
    });
  }

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderGrid();
  });

  renderGrid();
}

addShowcaseButtons();
initExamplesBrowser();
