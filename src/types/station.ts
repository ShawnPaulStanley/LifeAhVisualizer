export type ThemePresetId =
  | 'win95'
  | 'win98'
  | 'green-terminal'
  | 'pink-lcd'
  | 'dark-crt';

export type RetroFontId =
  | 'ms-sans'
  | 'vt323'
  | 'ibm-plex-mono'
  | 'silkscreen';

export type PlaybackStatus = 'stopped' | 'playing' | 'paused';

export type MenuId = 'disc' | 'view' | 'options' | 'help';

export type ActiveDialog =
  | null
  | 'track-info'
  | 'viz-settings'
  | 'export-settings'
  | 'about'
  | 'shortcuts';

export type BackgroundFitMode = 'cover' | 'contain' | 'stretch' | 'tile';

export type DinoStyleMode = 'classic' | 'theme';

export interface TrackMetadata {
  artist: string;
  title: string;
  album: string;
  year?: string;
  comment?: string;
  fileName: string;
  fileSize: number;
  format: string;
  sampleRate: number;
  channels: number;
  duration: number;
  artworkUrl: string | null;
  artworkMime?: string;
  hasEmbeddedArtist?: boolean;
  hasEmbeddedTitle?: boolean;
  hasEmbeddedAlbum?: boolean;
}

export interface ThemePalette {
  id: ThemePresetId;
  name: string;
  backgroundColor: string;
  windowColor: string;
  windowText: string;
  windowMutedText: string;
  titleBarColor: string;
  titleBarGradientColor: string;
  titleBarText: string;
  bevelLight: string;
  bevelHighlight: string;
  bevelShadow: string;
  bevelDark: string;
  inputBg: string;
  inputText: string;
  screenBg: string;
  screenGrid: string;
  timerColor: string;
  timerGhostColor: string;
  waveformColor: string;
  equalizerColor: string;
  equalizerPeakColor: string;
  recColor: string;
  accentColor: string;
}

export interface VisualConfig {
  presetId: ThemePresetId;
  windowTitle: string;
  backgroundColor: string;
  backgroundImageFit: BackgroundFitMode;
  windowColor: string;
  windowText: string;
  windowMutedText: string;
  titleBarColor: string;
  titleBarGradientColor: string;
  titleBarText: string;
  bevelLight: string;
  bevelHighlight: string;
  bevelShadow: string;
  bevelDark: string;
  inputBg: string;
  inputText: string;
  screenBg: string;
  screenGrid: string;
  timerColor: string;
  timerGhostColor: string;
  waveformColor: string;
  equalizerColor: string;
  equalizerPeakColor: string;
  recColor: string;
  accentColor: string;
  fontStyle: RetroFontId;
  waveformThickness: number;
  waveformHeight: number;
  eqBarCount: number;
  eqHeight: number;
  visualizationSize: number;
  visualizationIntensity: number;
  showAlbumArtwork: boolean;
  showWaveform: boolean;
  showEqualizer: boolean;
  showPlaybackControls: boolean;
  showRecIndicator: boolean;
  showDinoRunner: boolean;
  dinoStyle: DinoStyleMode;
  pixelateArtwork: boolean;
}

export interface ExportSettings {
  resolution: '1080p' | '720p';
  fps: 30 | 60;
  filename: string;
  videoBitrateMbps: number;
}

export interface ExportProgress {
  phase: 'idle' | 'preparing' | 'encoding' | 'muxing' | 'validating' | 'done' | 'error' | 'cancelled';
  percent: number;
  currentFrame: number;
  totalFrames: number;
  elapsedSeconds: number;
  etaSeconds: number | null;
  statusMessage: string;
  encoderBackend: 'webcodecs' | 'ffmpeg' | null;
  errorMessage?: string;
}

export interface AudioAnalysisFrame {
  timeDomain: Uint8Array;
  frequency: Uint8Array;
  rms: number;
  peak: number;
}

export type PressedControl =
  | null
  | 'min'
  | 'max'
  | 'close'
  | 'prev'
  | 'rew'
  | 'play'
  | 'pause'
  | 'stop'
  | 'fwd'
  | 'next'
  | 'eject'
  | 'mute';
