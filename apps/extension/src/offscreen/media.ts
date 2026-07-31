/** Mode B: hold getDisplayMedia stream and pull frames at adaptive rate. */

let stream: MediaStream | null = null;
let video: HTMLVideoElement | null = null;

export async function startDisplayCapture(): Promise<void> {
  stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 2 },
    audio: false,
  });
  video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;
  await video.play();
}

export async function grabFrame(): Promise<ImageBitmap | null> {
  if (!video || video.readyState < 2) return null;
  return createImageBitmap(video);
}

export function stopDisplayCapture(): void {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video = null;
}
