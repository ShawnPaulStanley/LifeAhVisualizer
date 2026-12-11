import React from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';

interface EqualizerVisualizerProps {
  rect: Rect;
  visible: boolean;
  onOpenSettings: () => void;
}

export const EqualizerVisualizer: React.FC<EqualizerVisualizerProps> = ({
  rect,
  visible,
  onOpenSettings,
}) => {
  if (!visible || rect.w <= 0 || rect.h <= 0) return null;

  return (
    <button
      type="button"
      aria-label="Pixelated vertical equalizer display"
      title="Pixelated Equalizer (click for visualization settings)"
      style={rectToPercentStyle(rect)}
      className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
      onClick={onOpenSettings}
    />
  );
};
