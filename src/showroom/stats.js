// Quality levels and frame-rate figures for the test room. No browser needed, so
// `npm run check` can test them.

export const QUALITY = {
  low: { label: 'LOW', pixelRatio: 1, bloom: false, shadows: { size: 0, fires: 0 } },
  high: { label: 'HIGH', pixelRatio: 1.5, bloom: true, shadows: { size: 1024, fires: 1 } },
  max: { label: 'MAX', pixelRatio: 2, bloom: true, shadows: { size: 2048, fires: 4 } },
};

// Average frame rate, and the rate of the slowest one frame in a hundred.
export function frameStats(frames) {
  if (!frames.length) return { fps: 0, low: 0 };
  const mean = frames.reduce((a, b) => a + b, 0) / frames.length;
  const sorted = [...frames].sort((a, b) => a - b);
  return { fps: Math.round(1000 / mean), low: Math.round(1000 / sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))]) };
}

export const graphicsReport = (i, version) => [
  `DUST & BONE v${version} · graphics test`,
  `Quality ${i.quality} · ${i.fps} FPS (slowest ${i.low})`,
  `${i.width}×${i.height} · ${i.calls} draw calls · ${i.triangles} triangles`,
  `Graphics card: ${i.gpu}`,
].join('\n');
