import React from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import type { PressedControl } from '../types/station';

interface TitleBarProps {
  minBtn: Rect;
  maxBtn: Rect;
  closeBtn: Rect;
  windowTitle: string;
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
  onPressChange: (control: PressedControl) => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  minBtn,
  maxBtn,
  closeBtn,
  windowTitle,
  onMinimize,
  onMaximize,
  onClose,
  onPressChange,
}) => {
  return (
    <>
      <button
        type="button"
        aria-label={`Minimize ${windowTitle}`}
        title="Minimize to Taskbar"
        style={rectToPercentStyle(minBtn)}
        className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
        onPointerDown={() => onPressChange('min')}
        onPointerUp={() => onPressChange(null)}
        onPointerLeave={() => onPressChange(null)}
        onClick={onMinimize}
      />
      <button
        type="button"
        aria-label="Toggle Fullscreen Preview"
        title="Maximize / Fullscreen Preview"
        style={rectToPercentStyle(maxBtn)}
        className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
        onPointerDown={() => onPressChange('max')}
        onPointerUp={() => onPressChange(null)}
        onPointerLeave={() => onPressChange(null)}
        onClick={onMaximize}
      />
      <button
        type="button"
        aria-label="Eject / Reset Player"
        title="Unload Track / Close Disc"
        style={rectToPercentStyle(closeBtn)}
        className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
        onPointerDown={() => onPressChange('close')}
        onPointerUp={() => onPressChange(null)}
        onPointerLeave={() => onPressChange(null)}
        onClick={onClose}
      />
    </>
  );
};
