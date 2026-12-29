/**
 * Reads the structure of a JPEG, PNG or WebP file: real format, metadata,
 * animation, size. The pixels are not decoded.
 */
export type ImageFormat = 'jpeg' | 'png' | 'webp';

export interface ImageReport {
  format: ImageFormat;
  /** Kinds of metadata found, such as "EXIF". Colour profiles are not listed. */
  metadata: string[];
  has_location: boolean;
  is_animated: boolean;
  /** The structure ends early or cannot be followed. */
  is_damaged: boolean;
}

interface Chunk {
  type: string;
  data: Buffer;
}

interface ChunkList {
  chunks: Chunk[];
  is_complete: boolean;
  /** Bytes after the end of the image, such as a second picture or a clip. */
  trailing: Buffer;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** tIME holds only the time of saving. */
const PLAIN_PNG_CHUNKS = new Set([
  'IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs', 'hIST', 'sPLT',
  'cICP', 'mDCV', 'cLLI', 'tIME',
]);
const PNG_ANIMATION_CHUNKS = new Set(['acTL', 'fcTL', 'fdAT']);
/** Written by Matplotlib and MATLAB. They name the program, not the person. */
const PLAIN_PNG_TEXT_PATTERN = /^(Software|Creation Time)\0[^\0]{0,120}$/;
const PLAIN_WEBP_CHUNKS = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ICCP']);
const WEBP_ANIMATION_CHUNKS = new Set(['ANIM', 'ANMF']);
const XMP_HEADER = 'http://ns.adobe.com/x';
const GPS_TAG = 0x8825;
const OTHER_FORMATS: [name: string, test: (bytes: Buffer) => boolean][] = [
  ['GIF', (bytes) => /^GIF8[79]a/.test(bytes.toString('latin1', 0, 6))],
  ['HEIC', (bytes) => /^ftyp(hei|hev|mif|msf)/.test(bytes.toString('latin1', 4, 11))],
  ['AVIF', (bytes) => bytes.toString('latin1', 4, 10) === 'ftypav'],
  ['MP4', (bytes) => bytes.toString('latin1', 4, 8) === 'ftyp'],
  ['PDF', (bytes) => bytes.toString('latin1', 0, 5) === '%PDF-'],
  ['BMP', (bytes) => bytes.toString('latin1', 0, 2) === 'BM'],
  ['TIFF', (bytes) => ['II*\0', 'MM\0*'].includes(bytes.toString('latin1', 0, 4))],
  ['SVG', (bytes) => /<svg[\s>]/i.test(bytes.toString('utf8', 0, 4096))],
  ['HTML', (bytes) => /<(!doctype html|html|script)[\s>]/i.test(bytes.toString('utf8', 0, 4096))],
];

export function detect_format(bytes: Buffer): ImageFormat | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Name of a format that is not accepted, for the error text. */
export function name_other_format(bytes: Buffer): string | null {
  return OTHER_FORMATS.find(([, test]) => test(bytes))?.[0] ?? null;
}

/** Position of the marker that follows the compressed data of a scan. */
function skip_jpeg_scan(bytes: Buffer, start: number): number {
  let position = start;
  while (position < bytes.length - 1) {
    const next = bytes[position + 1] ?? 0;
    if (bytes[position] === 0xff && next !== 0 && next !== 0xff && (next < 0xd0 || next > 0xd7)) return position;
    position += 1;
  }
  return bytes.length;
}

function list_jpeg_segments(bytes: Buffer): ChunkList {
  const chunks: Chunk[] = [];
  let position = 2;
  while (position + 4 <= bytes.length || bytes[position + 1] === 0xd9) {
    if (bytes[position] !== 0xff) break;
    const marker = bytes[position + 1] ?? 0;
    if (marker === 0xff) {
      position += 1;
      continue;
    }
    if (marker === 0xd9) return { chunks, is_complete: true, trailing: bytes.subarray(position + 2) };
    const length = bytes.readUInt16BE(position + 2);
    const end = position + 2 + length;
    if (length < 2 || end > bytes.length) break;
    chunks.push({ type: marker.toString(16), data: bytes.subarray(position + 4, end) });
    position = marker === 0xda ? skip_jpeg_scan(bytes, end) : end;
  }
  return { chunks, is_complete: false, trailing: Buffer.alloc(0) };
}

function list_png_chunks(bytes: Buffer): ChunkList {
  const chunks: Chunk[] = [];
  let position = PNG_SIGNATURE.length;
  while (position + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(position);
    const end = position + 12 + length;
    if (end > bytes.length) break;
    const type = bytes.toString('latin1', position + 4, position + 8);
    chunks.push({ type, data: bytes.subarray(position + 8, end - 4) });
    if (type === 'IEND') return { chunks, is_complete: true, trailing: bytes.subarray(end) };
    position = end;
  }
  return { chunks, is_complete: false, trailing: Buffer.alloc(0) };
}

function list_webp_chunks(bytes: Buffer): ChunkList {
  const chunks: Chunk[] = [];
  const file_end = 8 + bytes.readUInt32LE(4);
  let position = 12;
  while (position + 8 <= Math.min(file_end, bytes.length)) {
    const length = bytes.readUInt32LE(position + 4);
    const end = position + 8 + length;
    if (end > bytes.length) return { chunks, is_complete: false, trailing: Buffer.alloc(0) };
    chunks.push({ type: bytes.toString('latin1', position, position + 4), data: bytes.subarray(position + 8, end) });
    position = end + (length % 2);
  }
  return { chunks, is_complete: file_end <= bytes.length, trailing: bytes.subarray(file_end) };
}

/** True when the first directory of a TIFF block points to GPS data. */
function has_gps_directory(tiff: Buffer): boolean {
  if (tiff.length < 8) return false;
  const is_little = tiff.toString('latin1', 0, 2) === 'II';
  const read_16 = (offset: number) => (is_little ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset));
  const directory = is_little ? tiff.readUInt32LE(4) : tiff.readUInt32BE(4);
  if (directory + 2 > tiff.length) return false;
  const count = read_16(directory);
  for (let entry = 0; entry < count; entry += 1) {
    const offset = directory + 2 + entry * 12;
    if (offset + 12 > tiff.length) return false;
    if (read_16(offset) === GPS_TAG) return true;
  }
  return false;
}

function strip_exif_header(data: Buffer): Buffer {
  return data.toString('latin1', 0, 4) === 'Exif' ? data.subarray(6) : data;
}

function contains_location({ type, data }: Chunk): boolean {
  if (['e1', 'eXIf', 'EXIF'].includes(type) && has_gps_directory(strip_exif_header(data))) return true;
  return /GPS(Latitude|Longitude|Position)/.test(data.toString('latin1'));
}

/** Kind of metadata in a JPEG segment, or null for a part of the picture. */
function classify_jpeg_segment({ type, data }: Chunk): string | null {
  const marker = Number.parseInt(type, 16);
  if (marker === 0xfe) return '주석';
  if (marker < 0xe0 || marker > 0xef) return null;
  const header = data.toString('latin1', 0, 40);
  if (marker === 0xe0 && /^JF(IF|XX)\0/.test(header)) return null;
  if (marker === 0xe2 && header.startsWith('ICC_PROFILE\0')) return null;
  if (marker === 0xee && header.startsWith('Adobe')) return null;
  if (marker === 0xe1 && header.startsWith('Exif')) return 'EXIF';
  if (marker === 0xe1 && header.startsWith(XMP_HEADER)) return 'XMP';
  if (marker === 0xed) return 'IPTC';
  return `APP${marker - 0xe0}`;
}

function classify_png_chunk({ type, data }: Chunk): string | null {
  if (PLAIN_PNG_CHUNKS.has(type) || PNG_ANIMATION_CHUNKS.has(type)) return null;
  if (type === 'eXIf') return 'EXIF';
  if (type === 'tEXt' && PLAIN_PNG_TEXT_PATTERN.test(data.toString('latin1'))) return null;
  if (!['tEXt', 'iTXt', 'zTXt'].includes(type)) return `${type.replace(/[^A-Za-z]/g, '?')} 정보`;
  return data.toString('latin1', 0, 17).toLowerCase() === 'xml:com.adobe.xmp' ? 'XMP' : '글 정보';
}

function classify_webp_chunk({ type }: Chunk): string | null {
  if (PLAIN_WEBP_CHUNKS.has(type) || WEBP_ANIMATION_CHUNKS.has(type)) return null;
  if (type === 'EXIF') return 'EXIF';
  return type === 'XMP ' ? 'XMP' : `${type.replace(/[^A-Za-z0-9]/g, '?')} 정보`;
}

const READERS: Record<ImageFormat, { list: (bytes: Buffer) => ChunkList; classify: (chunk: Chunk) => string | null }> = {
  jpeg: { list: list_jpeg_segments, classify: classify_jpeg_segment },
  png: { list: list_png_chunks, classify: classify_png_chunk },
  webp: { list: list_webp_chunks, classify: classify_webp_chunk },
};

/** Null when the bytes are not a JPEG, PNG or WebP picture. */
export function inspect_image(bytes: Buffer): ImageReport | null {
  const format = detect_format(bytes);
  if (!format) return null;
  const { list, classify } = READERS[format];
  const { chunks, is_complete, trailing } = list(bytes);
  const kinds = chunks.map(classify).filter((kind) => kind !== null);
  if (trailing.some((byte) => byte !== 0)) kinds.push('그림 뒤에 붙은 자료');
  return {
    format,
    metadata: [...new Set(kinds)],
    has_location: chunks.some((chunk) => classify(chunk) !== null && contains_location(chunk)),
    is_animated: chunks.some(({ type }) => PNG_ANIMATION_CHUNKS.has(type) || WEBP_ANIMATION_CHUNKS.has(type)),
    is_damaged: !is_complete,
  };
}
