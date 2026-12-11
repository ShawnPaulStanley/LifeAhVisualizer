import { describe, expect, it } from 'vitest';
import { FFT_SIZE, OfflineAudioAnalyzer } from '../AudioEngine';

function createMockAudioBuffer(samples: Float32Array, sampleRate = 44100): AudioBuffer {
  return {
    sampleRate,
    length: samples.length,
    duration: samples.length / sampleRate,
    numberOfChannels: 1,
    getChannelData: () => samples,
    copyFromChannel: () => {},
    copyToChannel: () => {},
  } as unknown as AudioBuffer;
}

describe('OfflineAudioAnalyzer', () => {
  it('returns silent zeroed analysis for silent audio', () => {
    const analyzer = new OfflineAudioAnalyzer(FFT_SIZE);
    const silence = createMockAudioBuffer(new Float32Array(44100));
    const frame = analyzer.analyzeAtTime(silence, 0.5);

    expect(frame.rms).toBe(0);
    expect(frame.peak).toBe(0);
    expect(frame.timeDomain.every((v) => v === 128)).toBe(true);
    expect(frame.frequency.every((v) => v === 0)).toBe(true);
  });

  it('detects 440Hz sine energy in expected FFT bin and time-domain amplitude', () => {
    const sampleRate = 44100;
    const samples = new Float32Array(sampleRate);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = 0.8 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const analyzer = new OfflineAudioAnalyzer(FFT_SIZE);
    const buf = createMockAudioBuffer(samples, sampleRate);
    const frame = analyzer.analyzeAtTime(buf, 0.5);

    expect(frame.rms).toBeGreaterThan(0.5);
    expect(frame.peak).toBeGreaterThan(0.75);

    let maxBin = 0;
    let maxVal = 0;
    for (let k = 1; k < frame.frequency.length; k++) {
      if (frame.frequency[k] > maxVal) {
        maxVal = frame.frequency[k];
        maxBin = k;
      }
    }

    expect(maxBin).toBeGreaterThanOrEqual(19);
    expect(maxBin).toBeLessThanOrEqual(22);
    expect(maxVal).toBeGreaterThan(180);

    analyzer.reset();
    const afterReset = analyzer.analyzeAtTime(createMockAudioBuffer(new Float32Array(sampleRate)), 0.5);
    expect(afterReset.frequency.every((v) => v === 0)).toBe(true);
  });
});
