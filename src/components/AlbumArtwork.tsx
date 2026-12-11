import React, { useState } from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';

interface AlbumArtworkProps {
  rect: Rect;
  visible: boolean;
  onUploadArtworkFile: (file: File) => void;
  onTriggerArtworkPicker: () => void;
}

export const AlbumArtwork: React.FC<AlbumArtworkProps> = ({
  rect,
  visible,
  onUploadArtworkFile,
  onTriggerArtworkPicker,
}) => {
  const [dragging, setDragging] = useState(false);

  if (!visible || rect.w <= 0 || rect.h <= 0) return null;

  return (
    <button
      type="button"
      aria-label="Upload or replace album artwork"
      title="Click or drag an image here to set album artwork"
      style={rectToPercentStyle(rect)}
      className={`bg-transparent border-0 p-0 cursor-pointer focus:outline-none ${
        dragging ? 'ring-2 ring-yellow-300' : ''
      }`}
      onClick={onTriggerArtworkPicker}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
          onUploadArtworkFile(file);
        }
      }}
    />
  );
};
