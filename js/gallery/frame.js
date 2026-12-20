import { showcaseFromSearch, scriptUrl } from './showcases.js';
import { bindScaledFrame } from '../scaled_stage.js';

const STATUS_SELECTOR = '.showcase-frame__status';

async function startShowcase() {
  const name = showcaseFromSearch(window.location.search);
  const showcase = await import(scriptUrl(name));
  await showcase.default();
}

function closeDemo() {
  window.close();
  // If window.close() doesn't work (e.g., not opened by script), navigate back.
  if (!window.closed) {
    window.history.back();
  }
}

function setupCloseHandler() {
  const closeBtn = document.querySelector('.showcase-frame__close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeDemo);
  }

  // Click on the background (not the canvas/frame) to close.
  document.body.addEventListener('click', (event) => {
    if (event.target === document.body || event.target.classList.contains('showcase-frame')) {
      closeDemo();
    }
  });
}

function mountScaledShowcaseHost(status) {
  const params = new URLSearchParams(window.location.search);
  // Validate showcase parameter before creating the inner frame.
  const name = showcaseFromSearch(window.location.search);
  params.set('embed', '1');

  const frame = document.createElement('iframe');
  frame.className = 'showcase-frame__iframe';
  frame.title = `${name} showcase`;
  frame.allow = 'fullscreen';
  frame.src = `${window.location.pathname}?${params.toString()}`;
  frame.addEventListener('load', () => {
    status.remove();
  });

  document.body.append(frame);
  bindScaledFrame(document.body, frame);
  setupCloseHandler();
}

async function main() {
  const status = document.querySelector(STATUS_SELECTOR);
  const params = new URLSearchParams(window.location.search);

  if (params.get('embed') !== '1') {
    try {
      mountScaledShowcaseHost(status);
    } catch (error) {
      status.textContent = `Error: ${error.message}`;
      throw error;
    }
    return;
  }

  const closeBtn = document.querySelector('.showcase-frame__close');
  if (closeBtn) {
    closeBtn.remove();
  }

  try {
    await startShowcase();
    status.remove();
  } catch (error) {
    status.textContent = `Error: ${error.message}`;
    throw error;
  }
}

main();
