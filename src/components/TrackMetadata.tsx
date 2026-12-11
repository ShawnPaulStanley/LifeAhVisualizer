import React, { useState } from 'react';
import type { Rect } from '../constants/layout';
import { rectToPercentStyle } from '../constants/rectStyle';
import type { TrackMetadata, VisualConfig } from '../types/station';

interface TrackMetadataProps {
  artistRect: Rect;
  titleRect: Rect;
  albumRect: Rect;
  metadata: TrackMetadata | null;
  config: VisualConfig;
  onUpdateMetadata: (patch: Partial<Pick<TrackMetadata, 'artist' | 'title' | 'album'>>) => void;
}

type FieldKey = 'artist' | 'title' | 'album';

export const TrackMetadataFields: React.FC<TrackMetadataProps> = ({
  artistRect,
  titleRect,
  albumRect,
  metadata,
  config,
  onUpdateMetadata,
}) => {
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const [draft, setDraft] = useState('');

  const fields: { key: FieldKey; rect: Rect; value: string; label: string }[] = [
    { key: 'artist', rect: artistRect, value: metadata?.artist ?? '', label: 'Artist' },
    { key: 'title', rect: titleRect, value: metadata?.title ?? '', label: 'Track Title' },
    { key: 'album', rect: albumRect, value: metadata?.album ?? '', label: 'Description' },
  ];

  const commitEdit = (key: FieldKey) => {
    onUpdateMetadata({ [key]: draft.trim() || metadata?.[key] || '' });
    setEditing(null);
  };

  return (
    <>
      {fields.map((f) =>
        editing === f.key ? (
          <input
            key={f.key}
            type="text"
            autoFocus
            aria-label={`Edit ${f.label}`}
            value={draft}
            style={{
              ...rectToPercentStyle(f.rect),
              backgroundColor: config.inputBg,
              color: config.inputText,
              border: '2px solid #000080',
              padding: '0 8px',
              fontSize: '13px',
            }}
            className="z-30 focus:outline-none"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commitEdit(f.key)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') commitEdit(f.key);
              if (e.key === 'Escape') setEditing(null);
            }}
          />
        ) : (
          <button
            key={f.key}
            type="button"
            aria-label={`Edit ${f.label}`}
            title={`Click to edit ${f.label}`}
            style={rectToPercentStyle(f.rect)}
            className="bg-transparent border-0 p-0 cursor-text focus:outline-none"
            onClick={() => {
              setDraft(f.value);
              setEditing(f.key);
            }}
          />
        )
      )}
    </>
  );
};
