import React, { useRef } from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';

interface ProgressBarProps {
  trackRect: Rect;
  duration: number;
  hasAudio: boolean;
  onSeek: (timeSec: number) => void;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  trackRect,
  duration,
  hasAudio,
  onSeek,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const seekFromClientX = (clientX: number) => {
    if (!trackRef.current || !hasAudio || duration <= 0) return;
    const box = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - box.left) / Math.max(1, box.width)));
    onSeek(ratio * duration);
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Audio playback seek bar"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      tabIndex={hasAudio ? 0 : -1}
      style={rectToPercentStyle({
        x: trackRect.x,
        y: trackRect.y - 8,
        w: trackRect.w,
        h: trackRect.h + 16,
      })}
      className={`${hasAudio ? 'cursor-pointer' : 'cursor-default'} focus:outline-none`}
      onPointerDown={(e) => {
        if (!hasAudio) return;
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        seekFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) {
          seekFromClientX(e.clientX);
        }
      }}
      onPointerUp={(e) => {
        if (draggingRef.current) {
          draggingRef.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
    />
  );
};
