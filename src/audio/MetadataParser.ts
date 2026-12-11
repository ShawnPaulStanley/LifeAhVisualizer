export interface ParsedAudioMetadata {
  artist: string;
  title: string;
  album: string;
  year: string;
  comment: string;
  artworkBlob: Blob | null;
  artworkMime: string | null;
  hasEmbeddedArtist: boolean;
  hasEmbeddedTitle: boolean;
  hasEmbeddedAlbum: boolean;
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] +
    (bytes[offset + 1] << 8) +
    (bytes[offset + 2] << 16) +
    ((bytes[offset + 3] << 24) >>> 0)
  );
}

function readUint24BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 16) | (bytes[offset + 1] << 8) | bytes[offset + 2];
}

function removeUnsynchronisation(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push(bytes[i]);
    if (bytes[i] === 0xff && i + 1 < bytes.length && bytes[i + 1] === 0x00) {
      i++;
    }
  }
  return new Uint8Array(out);
}

function decodeAscii(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0) break;
    str += String.fromCharCode(bytes[i]);
  }
  return str.trim();
}

function decodeId3Text(raw: Uint8Array): string {
  if (raw.length === 0) return '';
  const encoding = raw[0];
  const payload = raw.subarray(1);
  return decodeTextWithEncoding(payload, encoding);
}

function decodeTextWithEncoding(payload: Uint8Array, encoding: number): string {
  if (payload.length === 0) return '';
  try {
    if (encoding === 0) {
      return new TextDecoder('iso-8859-1').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 1) {
      if (payload.length >= 2) {
        if (payload[0] === 0xff && payload[1] === 0xfe) {
          return new TextDecoder('utf-16le').decode(payload.subarray(2)).replace(/\0+$/g, '').trim();
        }
        if (payload[0] === 0xfe && payload[1] === 0xff) {
          return new TextDecoder('utf-16be').decode(payload.subarray(2)).replace(/\0+$/g, '').trim();
        }
      }
      return new TextDecoder('utf-16le').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0+$/g, '').trim();
    }
  } catch {
    // Fall back to iso-8859-1
  }
  return new TextDecoder('iso-8859-1').decode(payload).replace(/\0+$/g, '').trim();
}

function findTerminatorEnd(bytes: Uint8Array, start: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) {
        return i + 2;
      }
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i + 1;
  }
  return bytes.length;
}

function sniffImageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif';
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

function parseApicFrame(payload: Uint8Array, isV22: boolean): { blob: Blob; mime: string } | null {
  if (payload.length < 6) return null;
  const encoding = payload[0];
  let cursor = 1;
  let mime = 'image/jpeg';

  if (isV22) {
    const fmt = decodeAscii(payload.subarray(1, 4)).toUpperCase();
    cursor = 4;
    mime = fmt === 'PNG' ? 'image/png' : fmt === 'GIF' ? 'image/gif' : 'image/jpeg';
  } else {
    let endMime = cursor;
    while (endMime < payload.length && payload[endMime] !== 0) {
      endMime++;
    }
    const rawMime = decodeAscii(payload.subarray(cursor, endMime)).toLowerCase();
    if (rawMime.includes('/')) {
      mime = rawMime;
    } else if (rawMime === 'png') {
      mime = 'image/png';
    }
    cursor = endMime + 1;
  }

  if (cursor >= payload.length) return null;
  cursor += 1;
  cursor = findTerminatorEnd(payload, cursor, encoding);
  if (cursor >= payload.length) return null;

  const imageBytes = payload.subarray(cursor);
  const sniffed = sniffImageMime(imageBytes);
  const finalMime = sniffed || mime;
  if (!sniffed && !finalMime.startsWith('image/')) return null;

  const copy = new Uint8Array(imageBytes.byteLength);
  copy.set(imageBytes);
  return {
    blob: new Blob([copy.buffer], { type: finalMime }),
    mime: finalMime,
  };
}

function parseCommFrame(payload: Uint8Array): string {
  if (payload.length < 5) return '';
  const encoding = payload[0];
  const textStart = findTerminatorEnd(payload, 4, encoding);
  if (textStart >= payload.length) return '';
  return decodeTextWithEncoding(payload.subarray(textStart), encoding);
}

function parseId3v2(bytes: Uint8Array, result: Partial<ParsedAudioMetadata>): void {
  if (bytes.length < 10) return;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return;

  const majorVersion = bytes[3];
  if (majorVersion < 2 || majorVersion > 4) return;

  const flags = bytes[5];
  const hasUnsync = (flags & 0x80) !== 0;
  const hasExtHeader = (flags & 0x40) !== 0;
  const tagSize = readSynchsafeInt(bytes, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);

  let tagBody = bytes.subarray(10, tagEnd);
  if (hasUnsync && majorVersion < 4) {
    tagBody = removeUnsynchronisation(tagBody);
  }

  let offset = 0;
  if (hasExtHeader && tagBody.length >= 4) {
    const extSize =
      majorVersion === 4 ? readSynchsafeInt(tagBody, 0) : readUint32BE(tagBody, 0) + 4;
    offset = Math.min(tagBody.length, Math.max(4, extSize));
  }

  const headerSize = majorVersion === 2 ? 6 : 10;

  while (offset + headerSize <= tagBody.length) {
    if (tagBody[offset] === 0) break;

    let frameId = '';
    let frameSize = 0;
    let frameFlags = 0;

    if (majorVersion === 2) {
      frameId = String.fromCharCode(tagBody[offset], tagBody[offset + 1], tagBody[offset + 2]);
      frameSize = readUint24BE(tagBody, offset + 3);
    } else {
      frameId = String.fromCharCode(
        tagBody[offset],
        tagBody[offset + 1],
        tagBody[offset + 2],
        tagBody[offset + 3]
      );
      frameSize =
        majorVersion === 4
          ? readSynchsafeInt(tagBody, offset + 4)
          : readUint32BE(tagBody, offset + 4);
      frameFlags = (tagBody[offset + 8] << 8) | tagBody[offset + 9];
    }

    offset += headerSize;
    if (frameSize <= 0 || offset + frameSize > tagBody.length) break;

    let payload = tagBody.subarray(offset, offset + frameSize);
    offset += frameSize;

    if (majorVersion === 4) {
      const frameUnsync = (frameFlags & 0x0002) !== 0;
      const hasDataLength = (frameFlags & 0x0001) !== 0;
      if (hasDataLength && payload.length > 4) {
        payload = payload.subarray(4);
      }
      if (frameUnsync) {
        payload = removeUnsynchronisation(payload);
      }
    }

    if (frameId === 'TIT2' || frameId === 'TT2') {
      const val = decodeId3Text(payload);
      if (val) result.title = val;
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      const val = decodeId3Text(payload);
      if (val) result.artist = val;
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      const val = decodeId3Text(payload);
      if (val) result.album = val;
    } else if (frameId === 'TYER' || frameId === 'TDRC' || frameId === 'TYE') {
      const val = decodeId3Text(payload);
      if (val) result.year = val;
    } else if (frameId === 'COMM' || frameId === 'COM') {
      const val = parseCommFrame(payload);
      if (val && !result.comment) result.comment = val;
    } else if ((frameId === 'APIC' || frameId === 'PIC') && !result.artworkBlob) {
      const art = parseApicFrame(payload, majorVersion === 2);
      if (art) {
        result.artworkBlob = art.blob;
        result.artworkMime = art.mime;
      }
    }
  }
}

function parseId3v1(bytes: Uint8Array, result: Partial<ParsedAudioMetadata>): void {
  if (bytes.length < 128) return;
  const start = bytes.length - 128;
  if (bytes[start] !== 0x54 || bytes[start + 1] !== 0x41 || bytes[start + 2] !== 0x47) return;

  const decoder = new TextDecoder('iso-8859-1');
  const readField = (s: number, len: number) =>
    decoder.decode(bytes.subarray(s, s + len)).replace(/\0.*$/g, '').trim();

  if (!result.title) result.title = readField(start + 3, 30);
  if (!result.artist) result.artist = readField(start + 33, 30);
  if (!result.album) result.album = readField(start + 63, 30);
  if (!result.year) result.year = readField(start + 93, 4);
  if (!result.comment) result.comment = readField(start + 97, 28);
}

function parseWavInfo(bytes: Uint8Array, result: Partial<ParsedAudioMetadata>): void {
  if (bytes.length < 12) return;
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') return;

  const decoder = new TextDecoder('utf-8');
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkSize = readUint32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(bytes.length, dataStart + chunkSize);

    if (chunkId === 'LIST' && dataEnd - dataStart >= 4) {
      const listType = String.fromCharCode(
        bytes[dataStart],
        bytes[dataStart + 1],
        bytes[dataStart + 2],
        bytes[dataStart + 3]
      );
      if (listType === 'INFO') {
        let sub = dataStart + 4;
        while (sub + 8 <= dataEnd) {
          const subId = String.fromCharCode(
            bytes[sub],
            bytes[sub + 1],
            bytes[sub + 2],
            bytes[sub + 3]
          );
          const subSize = readUint32LE(bytes, sub + 4);
          const subDataStart = sub + 8;
          const subDataEnd = Math.min(dataEnd, subDataStart + subSize);
          const text = decoder
            .decode(bytes.subarray(subDataStart, subDataEnd))
            .replace(/\0+$/g, '')
            .trim();

          if (subId === 'INAM' && text && !result.title) result.title = text;
          if (subId === 'IART' && text && !result.artist) result.artist = text;
          if (subId === 'IPRD' && text && !result.album) result.album = text;
          if (subId === 'ICRD' && text && !result.year) result.year = text;
          if (subId === 'ICMT' && text && !result.comment) result.comment = text;

          sub = subDataStart + subSize + (subSize % 2);
        }
      }
    }

    offset = dataStart + chunkSize + (chunkSize % 2);
    if (chunkSize === 0 && offset === dataStart) break;
  }
}

export function deriveFallbackFromFilename(fileName: string): { artist: string; title: string } {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const parts = base.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || 'Unknown Artist',
      title: parts.slice(1).join(' - ').trim() || base || 'Untitled Track',
    };
  }
  return {
    artist: 'Unknown Artist',
    title: base || 'Untitled Track',
  };
}

export function detectAudioFormat(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string
): 'MP3' | 'WAV' | null {
  const lower = fileName.toLowerCase();
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return 'WAV';
  }
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return 'MP3';
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return 'MP3';
  }
  if (lower.endsWith('.wav') || mimeType === 'audio/wav' || mimeType === 'audio/x-wav') {
    return 'WAV';
  }
  if (lower.endsWith('.mp3') || mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') {
    return 'MP3';
  }
  return null;
}

export function parseAudioMetadata(buffer: ArrayBuffer, fileName: string): ParsedAudioMetadata {
  const bytes = new Uint8Array(buffer);
  const partial: Partial<ParsedAudioMetadata> = {};

  parseId3v2(bytes, partial);
  parseId3v1(bytes, partial);
  parseWavInfo(bytes, partial);

  const fallback = deriveFallbackFromFilename(fileName);

  return {
    artist: partial.artist || fallback.artist,
    title: partial.title || fallback.title,
    album: partial.album || (partial.year ? `Life Ah Visualizer (${partial.year})` : 'Life Ah Visualizer Audio Disc'),
    year: partial.year || '',
    comment: partial.comment || '',
    artworkBlob: partial.artworkBlob || null,
    artworkMime: partial.artworkMime || null,
    hasEmbeddedArtist: Boolean(partial.artist),
    hasEmbeddedTitle: Boolean(partial.title),
    hasEmbeddedAlbum: Boolean(partial.album),
  };
}
