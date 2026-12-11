import React from 'react';
import type { SceneLayout } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import type { PlaybackStatus, PressedControl } from '../types/station';

interface PlaybackControlsProps {
  buttons: SceneLayout['buttons'];
  visible: boolean;
  hasAudio: boolean;
  status: PlaybackStatus;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onPrevTrack: () => void;
  onRewind: () => void;
  onFastForward: () => void;
  onNextTrack: () => void;
  onEjectOrOpen: () => void;
  onPressChange: (control: PressedControl) => void;
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  buttons,
  visible,
  hasAudio,
  status,
  onPlay,
  onPause,
  onStop,
  onPrevTrack,
  onRewind,
  onFastForward,
  onNextTrack,
  onEjectOrOpen,
  onPressChange,
}) => {
  if (!visible) return null;

  const items: {
    key: keyof typeof buttons;
    label: string;
    title: string;
    onClick: () => void;
    disabled?: boolean;
  }[] = [
    {
      key: 'play',
      label: 'Play',
      title: status === 'playing' ? 'Playing' : 'Play (Space)',
      onClick: onPlay,
      disabled: !hasAudio,
    },
    {
      key: 'pause',
      label: 'Pause',
      title: 'Pause (Space)',
      onClick: onPause,
      disabled: !hasAudio,
    },
    {
      key: 'stop',
      label: 'Stop',
      title: 'Stop (S)',
      onClick: onStop,
      disabled: !hasAudio,
    },
    {
      key: 'prev',
      label: 'Previous / Restart track',
      title: 'Restart Track (00:00)',
      onClick: onPrevTrack,
      disabled: !hasAudio,
    },
    {
      key: 'rew',
      label: 'Skip backward 5 seconds',
      title: 'Rewind (-5s)',
      onClick: onRewind,
      disabled: !hasAudio,
    },
    {
      key: 'fwd',
      label: 'Skip forward 5 seconds',
      title: 'Fast Forward (+5s)',
      onClick: onFastForward,
      disabled: !hasAudio,
    },
    {
      key: 'next',
      label: 'Skip forward 15 seconds',
      title: 'Next (+15s)',
      onClick: onNextTrack,
      disabled: !hasAudio,
    },
    {
      key: 'eject',
      label: hasAudio ? 'Open or replace audio file' : 'Open audio file',
      title: 'Open Audio File (O)',
      onClick: onEjectOrOpen,
    },
  ];

  return (
    <>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-label={item.label}
          title={item.title}
          style={rectToPercentStyle(buttons[item.key])}
          className={`bg-transparent border-0 p-0 focus:outline-none ${
            item.disabled ? 'cursor-not-allowed' : 'cursor-pointer'
          }`}
          onPointerDown={() => {
            if (!item.disabled) onPressChange(item.key);
          }}
          onPointerUp={() => onPressChange(null)}
          onPointerLeave={() => onPressChange(null)}
          onClick={() => {
            if (!item.disabled) item.onClick();
          }}
        />
      ))}
    </>
  );
};
