import type { CSSProperties } from 'react';
import { SCENE_HEIGHT, SCENE_WIDTH, type Rect } from './layout';

export function rectToPercentStyle(rect: Rect): CSSProperties {
  return {
    position: 'absolute',
    left: `${(rect.x / SCENE_WIDTH) * 100}%`,
    top: `${(rect.y / SCENE_HEIGHT) * 100}%`,
    width: `${(rect.w / SCENE_WIDTH) * 100}%`,
    height: `${(rect.h / SCENE_HEIGHT) * 100}%`,
  };
}
