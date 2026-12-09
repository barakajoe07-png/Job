const VOICE_PREFIX = 'dp_voice_audio_v1_';

export interface LocalVoiceClip {
  dataUrl: string;
  mimeType: string;
  durationSec: number;
  sizeLabel: string;
  recordedAt: string;
}

export function formatAudioSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function saveVoiceClipToLocal(uid: string, clip: LocalVoiceClip): boolean {
  try {
    localStorage.setItem(`${VOICE_PREFIX}${uid}`, JSON.stringify(clip));
    return true;
  } catch {
    return false;
  }
}

export function getVoiceClipFromLocal(uid: string): LocalVoiceClip | null {
  try {
    const raw = localStorage.getItem(`${VOICE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalVoiceClip;
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode audio recording.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}
