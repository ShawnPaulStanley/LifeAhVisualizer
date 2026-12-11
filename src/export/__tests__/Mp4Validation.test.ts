import { describe, expect, it } from 'vitest';
import { sanitizeOutputFilename, validateMp4Blob } from '../MP4Encoder';

function makeBox(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.length);
  new DataView(out.buffer).setUint32(0, out.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  return out;
}

describe('MP4Encoder validation helpers', () => {
  it('validates a well-formed MP4 with ftyp, mdat, and moov containing vide + soun', async () => {
    const ftyp = makeBox('ftyp', new TextEncoder().encode('isom\0\0\x02\0isommp41'));
    const mdat = makeBox('mdat', new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));
    const moov = makeBox('moov', new TextEncoder().encode('trak...vide...trak...soun...'));

    const combined = new Uint8Array(ftyp.length + mdat.length + moov.length);
    combined.set(ftyp, 0);
    combined.set(mdat, ftyp.length);
    combined.set(moov, ftyp.length + mdat.length);

    const result = await validateMp4Blob(new Blob([combined], { type: 'video/mp4' }));
    expect(result.valid).toBe(true);
    expect(result.hasFtyp).toBe(true);
    expect(result.hasMoov).toBe(true);
    expect(result.hasMdat).toBe(true);
    expect(result.hasVideoTrack).toBe(true);
    expect(result.hasAudioTrack).toBe(true);
  });

  it('rejects a renamed WebM file masquerading as MP4', async () => {
    const webmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 1, 2, 3, 4]);
    const result = await validateMp4Blob(new Blob([webmBytes], { type: 'video/mp4' }));
    expect(result.valid).toBe(false);
    expect(result.hasFtyp).toBe(false);
  });

  it('rejects a video-only MP4 missing an audio track', async () => {
    const ftyp = makeBox('ftyp', new TextEncoder().encode('isom\0\0\x02\0isom'));
    const mdat = makeBox('mdat', new Uint8Array(32));
    const moov = makeBox('moov', new TextEncoder().encode('trak...vide...'));

    const combined = new Uint8Array(ftyp.length + mdat.length + moov.length);
    combined.set(ftyp, 0);
    combined.set(mdat, ftyp.length);
    combined.set(moov, ftyp.length + mdat.length);

    const result = await validateMp4Blob(new Blob([combined], { type: 'video/mp4' }));
    expect(result.valid).toBe(false);
    expect(result.hasVideoTrack).toBe(true);
    expect(result.hasAudioTrack).toBe(false);
  });

  it('sanitizes output filenames and enforces .mp4 extension', () => {
    expect(sanitizeOutputFilename('my:retro*mix')).toBe('my_retro_mix.mp4');
    expect(sanitizeOutputFilename('station.MP4')).toBe('station.MP4');
    expect(sanitizeOutputFilename('   ')).toBe('life-ah-visualizer-video.mp4');
  });
});
