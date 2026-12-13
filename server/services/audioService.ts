import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { ALLOWED_AUDIO_EXTENSIONS, MAX_AUDIO_BYTES } from '../../shared/taxonomy';

export interface ValidatedAudio {
  filename: string;
  storedPath: string;
  sizeBytes: number;
  sha256: string;
  mimetype: string;
  durationSec: number;
}

const MIME_BY_EXT: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.adts': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.webm': 'audio/webm',
};

export class AudioService {
  private static uploadDir = path.resolve(
    process.env.STORAGE_DIR || process.cwd(),
    process.env.STORAGE_DIR ? 'uploads' : 'storage/uploads'
  );

  public static getUploadDir(): string {
    return this.uploadDir;
  }

  public static ensureUploadDir(): void {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  public static getMimeType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    return MIME_BY_EXT[ext] || 'application/octet-stream';
  }

  public static probeDurationSec(filePath: string): number {
    // 1. Prefer ffprobe for accurate duration across WAV, MP3, M4A, OGG, OPUS, WEBM, AAC
    try {
      const stdout = execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-show_entries',
          'format=duration',
          '-of',
          'default=noprint_wrappers=1:nokey=1',
          filePath,
        ],
        { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();

      const parsed = parseFloat(stdout);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Number(parsed.toFixed(2));
      }
    } catch {
      // Fall through to WAV header calculation
    }

    // 2. Fallback: parse standard RIFF/WAVE header byte rate
    try {
      const fd = fs.openSync(filePath, 'r');
      try {
        const header = Buffer.alloc(44);
        const bytesRead = fs.readSync(fd, header, 0, 44, 0);
        if (
          bytesRead >= 44 &&
          header.toString('ascii', 0, 4) === 'RIFF' &&
          header.toString('ascii', 8, 12) === 'WAVE'
        ) {
          const byteRate = header.readUInt32LE(28);
          if (byteRate > 0) {
            const stat = fs.fstatSync(fd);
            const dataBytes = Math.max(0, stat.size - 44);
            return Number((dataBytes / byteRate).toFixed(2));
          }
        }
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      // Ignore probe error and return safe default
    }

    return 1.0;
  }

  public static resolveSafeAudioPath(storedPath: string): string | null {
    if (!storedPath || typeof storedPath !== 'string') return null;

    const allowedRoots = [
      this.uploadDir,
      path.resolve(process.cwd(), 'public/demo-data'),
      path.resolve(process.cwd(), 'demo-data'),
    ];

    const candidates: string[] = [];
    if (storedPath.startsWith('/demo-data/')) {
      const rel = storedPath.replace(/^\/+/, '');
      candidates.push(path.resolve(process.cwd(), 'public', rel));
      candidates.push(path.resolve(process.cwd(), rel));
      candidates.push(path.resolve(process.cwd(), 'public/demo-data/synthetic', path.basename(rel)));
      candidates.push(path.resolve(process.cwd(), 'demo-data/synthetic', path.basename(rel)));
    } else {
      candidates.push(path.resolve(storedPath));
    }

    for (const resolved of candidates) {
      const withinAllowedRoot = allowedRoots.some(
        (root) => resolved === root || resolved.startsWith(root + path.sep)
      );
      if (withinAllowedRoot && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        return resolved;
      }
    }

    return null;
  }

  public static verifyAudioMagicBytes(ext: string, buffer: Buffer): boolean {
    if (!buffer || buffer.length < 4) return false;

    const headAscii4 = buffer.slice(0, 4).toString('ascii');
    switch (ext) {
      case '.wav':
        return buffer.length >= 12 && headAscii4 === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WAVE';
      case '.mp3':
        return (
          headAscii4.startsWith('ID3') ||
          (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
        );
      case '.ogg':
        return headAscii4 === 'OggS';
      case '.opus':
        return (
          headAscii4 === 'OggS' ||
          (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3)
        );
      case '.m4a':
        return buffer.length >= 8 && buffer.slice(4, 8).toString('ascii') === 'ftyp';
      case '.aac':
      case '.adts':
        return (
          (buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0) ||
          (buffer.length >= 8 && buffer.slice(4, 8).toString('ascii') === 'ftyp') ||
          headAscii4.startsWith('ADIF')
        );
      case '.webm':
        return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
      default:
        return false;
    }
  }

  public static validateAudioFile(file: Express.Multer.File): ValidatedAudio {
    this.ensureUploadDir();

    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new Error('No audio file uploaded or file is empty.');
    }

    if (file.size > MAX_AUDIO_BYTES) {
      throw new Error(`File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds maximum limit of 25MB.`);
    }

    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_AUDIO_EXTENSIONS.includes(ext)) {
      throw new Error(`Unsupported audio format '${ext}'. Supported formats: ${ALLOWED_AUDIO_EXTENSIONS.join(', ')}`);
    }

    if (!this.verifyAudioMagicBytes(ext, file.buffer)) {
      throw new Error(`Uploaded file binary signature does not match declared '${ext}' audio format.`);
    }

    // Compute SHA-256 fingerprint
    const hash = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Safe filename
    const safeName = `${Date.now()}_${path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const targetPath = path.join(this.uploadDir, safeName);

    fs.writeFileSync(targetPath, file.buffer);
    const durationSec = this.probeDurationSec(targetPath);

    return {
      filename: file.originalname,
      storedPath: targetPath,
      sizeBytes: file.size,
      sha256: hash,
      mimetype: file.mimetype || this.getMimeType(targetPath),
      durationSec,
    };
  }

  public static getDemoAudioPath(): string {
    const demoPath = path.resolve(process.cwd(), 'public/demo-data/synthetic/case-cr-123-2026.wav');
    if (!fs.existsSync(demoPath)) {
      const altPath = path.resolve(process.cwd(), 'demo-data/synthetic/case-cr-123-2026.wav');
      if (fs.existsSync(altPath)) return altPath;
    }
    return demoPath;
  }
}

