import React from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import { formatTime } from '../rendering/VideoRenderer';
import type { PlaybackStatus } from '../types/station';

interface DigitalTimerProps {
  rect: Rect;
  currentTime: number;
  duration: number;
  status: PlaybackStatus;
}

export const DigitalTimer: React.FC<DigitalTimerProps> = ({
  rect,
  currentTime,
  duration,
  status,
}) => {
  const remaining = Math.max(0, duration - currentTime);
  return (
    <div
      role="timer"
      aria-label={`Elapsed ${formatTime(currentTime)}, Total ${formatTime(duration)}, Remaining ${formatTime(remaining)}, Status ${status}`}
      style={rectToPercentStyle(rect)}
      className="pointer-events-none select-none"
    />
  );
};
