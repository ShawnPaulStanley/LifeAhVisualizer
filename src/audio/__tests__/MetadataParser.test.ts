import { describe, expect, it } from 'vitest';
import {
  deriveFallbackFromFilename,
  detectAudioFormat,
  parseAudioMetadata,
} from '../MetadataParser';

function makeSynchsafe(value: number): Uint8Array {
  return new Uint8Array([
    (value >> 21) & 0x7f,
    (value >> 14) & 0x7f,
    (value >> 7) & 0x7f,
    value & 0x7f,
  ]);
}

function makeU32BE(value: number): Uint8Array {
  return new Uint8Array([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
}

function makeId3v23TextFrame(id: string, text: string): Uint8Array {
  const enc = new TextEncoder().encode(text);
  const payload = new Uint8Array(1 + enc.length);
  payload[0] = 3;
  payload.set(enc, 1);

  const out = new Uint8Array(10 + payload.length);
  for (let i = 0; i < 4; i++) out[i] = id.charCodeAt(i);
  out.set(makeU32BE(payload.length), 4);
  out.set(payload, 10);
  return out;
}

function makeId3v23ApicPngFrame(pngBytes: Uint8Array): Uint8Array {
  const mime = new TextEncoder().encode('image/png');
  const payload = new Uint8Array(1 + mime.length + 1 + 1 + 1 + pngBytes.length);
  let p = 0;
  payload[p++] = 0;
  payload.set(mime, p);
  p += mime.length;
  payload[p++] = 0;
  payload[p++] = 3;
  payload[p++] = 0;
  payload.set(pngBytes, p);

  const out = new Uint8Array(10 + payload.length);
  out.set(new TextEncoder().encode('APIC'), 0);
  out.set(makeU32BE(payload.length), 4);
  out.set(payload, 10);
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

describe('MetadataParser', () => {
  it('detects MP3, WAV, and rejects unsupported formats', () => {
    const id3Bytes = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]);
    expect(detectAudioFormat(id3Bytes, 'song.mp3', 'audio/mpeg')).toBe('MP3');

    const mpegSync = new Uint8Array([0xff, 0xfb, 0x90, 0x64]);
    expect(detectAudioFormat(mpegSync, 'raw.mp3', '')).toBe('MP3');

    const wavBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45,
    ]);
    expect(detectAudioFormat(wavBytes, 'clip.wav', 'audio/wav')).toBe('WAV');

    const txtBytes = new TextEncoder().encode('hello world');
    expect(detectAudioFormat(txtBytes, 'notes.txt', 'text/plain')).toBeNull();
  });

  it('extracts ID3v2.3 metadata and embedded APIC PNG artwork', () => {
    const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const frames = concatBytes(
      makeId3v23TextFrame('TIT2', 'Midnight Drive'),
      makeId3v23TextFrame('TPE1', 'FM-95'),
      makeId3v23TextFrame('TALB', 'Neon Cassette'),
      makeId3v23TextFrame('TYER', '1997'),
      makeId3v23ApicPngFrame(fakePng)
    );
    const header = concatBytes(
      new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0]),
      makeSynchsafe(frames.length)
    );
    const full = concatBytes(header, frames, new Uint8Array([0xff, 0xfb, 0x90, 0x00]));

    const parsed = parseAudioMetadata(toArrayBuffer(full), 'ignored.mp3');
    expect(parsed.title).toBe('Midnight Drive');
    expect(parsed.artist).toBe('FM-95');
    expect(parsed.album).toBe('Neon Cassette');
    expect(parsed.year).toBe('1997');
    expect(parsed.hasEmbeddedTitle).toBe(true);
    expect(parsed.hasEmbeddedArtist).toBe(true);
    expect(parsed.hasEmbeddedAlbum).toBe(true);
    expect(parsed.artworkBlob).not.toBeNull();
    expect(parsed.artworkMime).toBe('image/png');
  });

  it('falls back to ID3v1 tags when ID3v2 is absent', () => {
    const audio = new Uint8Array(256);
    const tagStart = 128;
    const enc = new TextEncoder();
    audio.set(enc.encode('TAG'), tagStart);
    audio.set(enc.encode('Track Nine'), tagStart + 3);
    audio.set(enc.encode('Retro Artist'), tagStart + 33);
    audio.set(enc.encode('Disc 01'), tagStart + 63);
    audio.set(enc.encode('1995'), tagStart + 93);

    const parsed = parseAudioMetadata(audio.buffer, 'test.mp3');
    expect(parsed.title).toBe('Track Nine');
    expect(parsed.artist).toBe('Retro Artist');
    expect(parsed.album).toBe('Disc 01');
    expect(parsed.year).toBe('1995');
  });

  it('extracts WAV RIFF LIST INFO chunks', () => {
    const makeInfoSub = (id: string, val: string) => {
      const valBytes = new TextEncoder().encode(val + '\0');
      const paddedLen = valBytes.length + (valBytes.length % 2);
      const buf = new Uint8Array(8 + paddedLen);
      buf.set(new TextEncoder().encode(id), 0);
      new DataView(buf.buffer).setUint32(4, valBytes.length, true);
      buf.set(valBytes, 8);
      return buf;
    };

    const infoBody = concatBytes(
      new TextEncoder().encode('INFO'),
      makeInfoSub('INAM', 'Wave Synth'),
      makeInfoSub('IART', 'PCM Lab'),
      makeInfoSub('IPRD', 'Studio Master')
    );
    const listHeader = new Uint8Array(8);
    listHeader.set(new TextEncoder().encode('LIST'), 0);
    new DataView(listHeader.buffer).setUint32(4, infoBody.length, true);

    const riffHeader = new Uint8Array(12);
    riffHeader.set(new TextEncoder().encode('RIFF'), 0);
    new DataView(riffHeader.buffer).setUint32(4, 4 + listHeader.length + infoBody.length, true);
    riffHeader.set(new TextEncoder().encode('WAVE'), 8);

    const wav = concatBytes(riffHeader, listHeader, infoBody);
    const parsed = parseAudioMetadata(toArrayBuffer(wav), 'sample.wav');
    expect(parsed.title).toBe('Wave Synth');
    expect(parsed.artist).toBe('PCM Lab');
    expect(parsed.album).toBe('Studio Master');
  });

  it('derives clean artist and title from filename when tags are missing', () => {
    expect(deriveFallbackFromFilename('Daft_Punk - Around_the_World.mp3')).toEqual({
      artist: 'Daft Punk',
      title: 'Around the World',
    });
    expect(deriveFallbackFromFilename('chill_beat.wav')).toEqual({
      artist: 'Unknown Artist',
      title: 'chill beat',
    });
  });
});
