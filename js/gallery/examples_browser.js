export const EXAMPLES_MANIFEST_URL = '/demos/wasm/examples.json';
export const DEMO_FRAME_URL = '/demos/wasm/demo-frame.html';
export const ALL_LIBS = 'all';

const EXAMPLE_NAME_PATTERN = /^[a-z0-9_]+$/;

const LIBRARY_LABELS = {
  bevy_composable_dragging: 'Dragging',
  bevy_gradmesh: 'Gradmesh',
};

export function checkExampleName(name) {
  if (typeof name !== 'string' || !EXAMPLE_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid example name "${name}": use lowercase letters, digits and underscores`);
  }
  return name;
}

export function exampleFrameUrl(name) {
  return `${DEMO_FRAME_URL}?example=${checkExampleName(name)}`;
}

export function libraryLabel(lib) {
  return LIBRARY_LABELS[lib] || lib;
}

export function parseExamplesManifest(entries) {
  if (!Array.isArray(entries)) {
    throw new Error(`${EXAMPLES_MANIFEST_URL} must hold a list of examples`);
  }
  const seen = new Set();
  const parsed = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') {
      throw new Error('Each example entry must be an object');
    }
    const name = checkExampleName(entry.name);
    if (seen.has(name)) {
      throw new Error(`Duplicate example name "${name}" in manifest`);
    }
    seen.add(name);
    if (typeof entry.lib !== 'string' || entry.lib.trim() === '') {
      throw new Error(`Example "${name}" is missing a valid lib`);
    }
    if (typeof entry.title !== 'string' || entry.title.trim() === '') {
      throw new Error(`Example "${name}" is missing a valid title`);
    }
    if (typeof entry.source !== 'string' || !entry.source.startsWith('https://')) {
      throw new Error(`Example "${name}" is missing a valid https source URL`);
    }
    parsed.push({
      name,
      lib: entry.lib.trim(),
      title: entry.title.trim(),
      source: entry.source.trim(),
    });
  }
  return parsed.sort((a, b) => a.title.localeCompare(b.title));
}

export function countByLibrary(examples) {
  const counts = {
    [ALL_LIBS]: examples.length,
    bevy_composable_dragging: 0,
    bevy_gradmesh: 0,
  };
  for (const example of examples) {
    counts[example.lib] = (counts[example.lib] || 0) + 1;
  }
  return counts;
}

export function filterExamples(examples, { lib = ALL_LIBS, query = '' } = {}) {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return examples.filter((example) => {
    if (lib !== ALL_LIBS && example.lib !== lib) {
      return false;
    }
    if (tokens.length === 0) {
      return true;
    }
    const haystack = `${example.title} ${example.name} ${example.lib} ${libraryLabel(example.lib)}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}
