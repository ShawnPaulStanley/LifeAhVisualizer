import React, { useRef } from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import type { PressedControl } from '../types/station';

interface VolumeSliderProps {
  muteBtn: Rect;
  trackRect: Rect;
  visible: boolean;
  volume: number;
  muted: boolean;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onPressChange: (control: PressedControl) => void;
}

export const VolumeSlider: React.FC<VolumeSliderProps> = ({
  muteBtn,
  trackRect,
  visible,
  volume,
  muted,
  onToggleMute,
  onChangeVolume,
  onPressChange,
}) => {
  const sliderRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  if (!visible) return null;

  const updateFromClientY = (clientY: number) => {
    if (!sliderRef.current) return;
    const box = sliderRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (box.bottom - clientY) / Math.max(1, box.height)));
    onChangeVolume(ratio);
  };

  return (
    <>
      <div
        ref={sliderRef}
        role="slider"
        aria-label="Master Volume"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((muted ? 0 : volume) * 100)}
        title={`Volume: ${Math.round((muted ? 0 : volume) * 100)}%`}
        tabIndex={0}
        style={rectToPercentStyle({
          x: trackRect.x - 16,
          y: trackRect.y - 6,
          w: trackRect.w + 32,
          h: trackRect.h + 12,
        })}
        className="cursor-pointer focus:outline-none"
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            updateFromClientY(e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (draggingRef.current) {
            draggingRef.current = false;
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
      />
      <button
        type="button"
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        aria-pressed={muted}
        title={muted ? 'Unmute (M)' : 'Mute (M)'}
        style={rectToPercentStyle(muteBtn)}
        className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
        onPointerDown={() => onPressChange('mute')}
        onPointerUp={() => onPressChange(null)}
        onPointerLeave={() => onPressChange(null)}
        onClick={onToggleMute}
      />
    </>
  );
};
