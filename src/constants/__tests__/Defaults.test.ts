import { describe, expect, it } from 'vitest';
import { computeSceneLayout } from '../layout';
import { createDefaultVisualConfig } from '../themes';

describe('Default config & scene layout', () => {
  it('uses Screenshot 3 defaults and Dino / background settings', () => {
    const cfg = createDefaultVisualConfig();
    expect(cfg.windowTitle).toBe('Life Ah? Pathukalam!');
    expect(cfg.pixelateArtwork).toBe(false);
    expect(cfg.showDinoRunner).toBe(true);
    expect(cfg.dinoStyle).toBe('classic');
    expect(cfg.backgroundImageFit).toBe('cover');
  });

  it('places Dino Runner bay cleanly between Progress bar and Status bar without overlap', () => {
    for (const visualizationSize of [0.75, 1.0, 1.35]) {
      const cfg = { ...createDefaultVisualConfig(), visualizationSize };
      const layout = computeSceneLayout(cfg);
      expect(layout.dinoRect.y).toBeGreaterThanOrEqual(layout.progressBar.y + layout.progressBar.h);
      expect(layout.dinoRect.y + layout.dinoRect.h).toBeLessThanOrEqual(layout.statusBar.y);
      expect(layout.dinoRect.h).toBeGreaterThanOrEqual(96);
    }
  });
});
