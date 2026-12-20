export const VIRTUAL_WIDTH = 1280;
export const VIRTUAL_HEIGHT = 720;

export function computeFitTransform(
  containerWidth,
  containerHeight,
  virtualWidth = VIRTUAL_WIDTH,
  virtualHeight = VIRTUAL_HEIGHT,
) {
  if (
    !(containerWidth > 0) ||
    !(containerHeight > 0) ||
    !(virtualWidth > 0) ||
    !(virtualHeight > 0)
  ) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }
  const scale = Math.min(containerWidth / virtualWidth, containerHeight / virtualHeight);
  const offsetX = (containerWidth - virtualWidth * scale) / 2;
  const offsetY = (containerHeight - virtualHeight * scale) / 2;
  return { scale, offsetX, offsetY };
}

export function applyScaledFrameLayout(
  frame,
  containerWidth,
  containerHeight,
  virtualWidth = VIRTUAL_WIDTH,
  virtualHeight = VIRTUAL_HEIGHT,
) {
  const { scale, offsetX, offsetY } = computeFitTransform(
    containerWidth,
    containerHeight,
    virtualWidth,
    virtualHeight,
  );
  frame.style.position = 'absolute';
  frame.style.top = '0';
  frame.style.left = '0';
  frame.style.width = `${virtualWidth}px`;
  frame.style.height = `${virtualHeight}px`;
  frame.style.transformOrigin = '0 0';
  frame.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
}

export function bindScaledFrame(
  container,
  frame,
  { virtualWidth = VIRTUAL_WIDTH, virtualHeight = VIRTUAL_HEIGHT } = {},
) {
  const update = () => {
    applyScaledFrameLayout(
      frame,
      container.clientWidth,
      container.clientHeight,
      virtualWidth,
      virtualHeight,
    );
  };

  update();

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => observer.disconnect();
  }

  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
}
