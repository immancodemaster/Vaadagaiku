// Shrinks owner videos in the browser before upload: 720p (short side), H.264, ~10-15 MB per minute.
// Each tenant view downloads the whole file, so smaller videos keep Firebase download costs low.
export const MAX_VIDEO_SECONDS = 60;
const SKIP_BELOW_MB = 8; // already small enough, upload as is

export function videoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(isFinite(v.duration) ? v.duration : 0); };
    v.onerror = () => { URL.revokeObjectURL(url); resolve(0); }; // unknown: let it through
    v.src = url;
  });
}

export async function compressVideo(
  file: File,
  onProgress?: (percent: number) => void
): Promise<File> {
  if (file.size <= SKIP_BELOW_MB * 1024 * 1024) return file;

  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { fetchFile, toBlobURL } = await import('@ffmpeg/util');

  const ffmpeg = new FFmpeg();
  ffmpeg.on('progress', ({ progress }) => {
    if (progress >= 0 && progress <= 1) onProgress?.(Math.round(progress * 100));
  });

  await ffmpeg.load({
    coreURL: await toBlobURL('https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js', 'text/javascript'),
    wasmURL: await toBlobURL('https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm', 'application/wasm'),
  });

  const ext = file.name.split('.').pop() || 'mp4';
  const inputName = `input.${ext}`;
  await ffmpeg.writeFile(inputName, await fetchFile(file));

  await ffmpeg.exec([
    '-i', inputName,
    '-t', String(MAX_VIDEO_SECONDS),
    // 720 on the short side, works for portrait and landscape phone videos
    '-vf', "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)'",
    '-c:v', 'libx264', '-crf', '28', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k',
    '-movflags', 'faststart',
    'output.mp4',
  ]);

  const data = await ffmpeg.readFile('output.mp4');
  ffmpeg.terminate();
  const src = data as unknown as Uint8Array;
  if (src.byteLength === 0 || src.byteLength >= file.size) return file;
  const copy = src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength) as ArrayBuffer;
  return new File([copy], 'video.mp4', { type: 'video/mp4' });
}
