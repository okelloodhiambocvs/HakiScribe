import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

export interface WavFormatCheck {
  valid: boolean;
  reason?: string;
  durationSec?: number;
}

export function checkWavFormat(filePath: string): WavFormatCheck {
  try {
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(44);
      const bytesRead = fs.readSync(fd, header, 0, 44, 0);
      if (bytesRead < 44) return { valid: false, reason: 'file smaller than a WAV header (44 bytes)' };
      if (header.toString('ascii', 0, 4) !== 'RIFF' || header.toString('ascii', 8, 12) !== 'WAVE') {
        return { valid: false, reason: 'not a RIFF/WAVE container' };
      }
      const channels = header.readUInt16LE(22);
      const sampleRate = header.readUInt32LE(24);
      const bitsPerSample = header.readUInt16LE(34);
      if (channels !== 1) return { valid: false, reason: `expected mono audio, found ${channels} channels` };
      if (bitsPerSample !== 16) return { valid: false, reason: `expected 16-bit PCM, found ${bitsPerSample}-bit` };
      if (sampleRate !== 16000 && sampleRate !== 24000) {
        return { valid: false, reason: `expected 16 kHz or 24 kHz, found ${sampleRate} Hz` };
      }
      const stat = fs.fstatSync(fd);
      const dataBytes = Math.max(0, stat.size - 44);
      const durationSec = dataBytes / (sampleRate * 2);
      if (durationSec > 600) {
        return { valid: false, reason: `audio exceeds 10-minute API cap (${durationSec.toFixed(0)}s)` };
      }
      return { valid: true, durationSec };
    } finally {
      fs.closeSync(fd);
    }
  } catch (err: any) {
    return { valid: false, reason: err?.message || 'unreadable audio file' };
  }
}

export function normalizeAudioForMetaAsr(filePath: string): {
  wavPath: string;
  check: WavFormatCheck;
  cleanup: () => void;
} {
  const directCheck = checkWavFormat(filePath);
  if (directCheck.valid) {
    return { wavPath: filePath, check: directCheck, cleanup: () => {} };
  }

  const tempPath = path.join(
    os.tmpdir(),
    `hakiscribe-norm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.wav`
  );
  try {
    execFileSync(
      'ffmpeg',
      ['-y', '-i', filePath, '-ac', '1', '-ar', '16000', '-sample_fmt', 's16', '-f', 'wav', tempPath],
      { timeout: 30000, stdio: 'pipe' }
    );
    const convertedCheck = checkWavFormat(tempPath);
    if (convertedCheck.valid) {
      return {
        wavPath: tempPath,
        check: convertedCheck,
        cleanup: () => {
          try {
            fs.rmSync(tempPath, { force: true });
          } catch {}
        },
      };
    }
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {}
    return { wavPath: filePath, check: convertedCheck, cleanup: () => {} };
  } catch {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {}
    return { wavPath: filePath, check: directCheck, cleanup: () => {} };
  }
}
