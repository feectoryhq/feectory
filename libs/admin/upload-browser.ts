// Browser side of an /admin video upload. The file never passes through the
// app's server: we hash it, grab two JPEG frames, ask the server for signed
// links (a server action), PUT the parts straight to the Data API, then tell
// the server to record the file.

import type { AdminItemMedia, UploadTicket } from "./types";

const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
export const MAX_VIDEO_BYTES = 95 * 1024 * 1024;

/** The upload's content type, from the file or its extension; null if unsupported. */
export function videoTypeOf(file: { name: string; type: string }): string | null {
  if (Object.values(VIDEO_TYPES).includes(file.type)) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return VIDEO_TYPES[ext] ?? null;
}

export async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function once(target: HTMLMediaElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener(event, ok);
      target.removeEventListener("error", fail);
    };
    const ok = () => {
      cleanup();
      resolve();
    };
    const fail = () => {
      cleanup();
      reject(new Error("The browser can't read this video. Try an MP4 (H.264)."));
    };
    target.addEventListener(event, ok);
    target.addEventListener("error", fail);
  });
}

function frame(video: HTMLVideoElement, width: number): Promise<Blob> {
  const w = Math.min(width, video.videoWidth);
  const h = Math.round((w * video.videoHeight) / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't capture a frame."))), "image/jpeg", 0.82));
}

// After a seek, the first decode can finish after "seeked", and drawing then
// gives a blank frame. Wait for the frame to be presented (or a short while).
function frameReady(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve) => {
    const done = () => resolve();
    const withCallback = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    withCallback.requestVideoFrameCallback?.(done);
    setTimeout(done, 300);
  });
}

export interface VideoDetails {
  width: number;
  height: number;
  durationSeconds: number;
  poster: Blob;
  thumb: Blob;
}

/** Size, length and two frames (poster up to 1080 px wide, thumbnail 480 px) from about 1 second in. */
export async function readVideo(file: Blob): Promise<VideoDetails> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await once(video, "loadedmetadata");
    const at = Number.isFinite(video.duration) ? Math.min(1, video.duration / 2) : 0;
    video.currentTime = at;
    await once(video, "seeked");
    await frameReady(video);
    return {
      width: video.videoWidth,
      height: video.videoHeight,
      durationSeconds: Number.isFinite(video.duration) ? Math.round(video.duration * 10) / 10 : 0,
      poster: await frame(video, 1080),
      thumb: await frame(video, 480),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function put(url: string, body: Blob, type: string, onProgress?: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = `Upload failed (${xhr.status}).`;
      try {
        message = (JSON.parse(xhr.responseText) as { error?: string }).error ?? message;
      } catch {
        // Keep the generic message.
      }
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    xhr.send(body);
  });
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export interface UploadSteps {
  start: (input: { sha256: string; contentType: string; bytes: number }) => Promise<Result<UploadTicket>>;
  complete: (sha256: string, details: { width: number; height: number; durationSeconds: number }) => Promise<Result<AdminItemMedia>>;
}

export type UploadPhase = "reading" | "uploading" | "saving";

/** Runs the whole upload; reports progress from 0 to 1 while the video is sent. */
export async function uploadVideo(
  file: File,
  steps: UploadSteps,
  onPhase: (phase: UploadPhase, progress?: number) => void,
): Promise<{ media: AdminItemMedia; details: VideoDetails }> {
  const type = videoTypeOf(file);
  if (!type) throw new Error("Use an MP4, MOV or WebM video.");
  if (file.size > MAX_VIDEO_BYTES) throw new Error("Videos can be up to 95 MB. Compress it and try again.");

  onPhase("reading");
  const [sha256, details] = await Promise.all([sha256Hex(file), readVideo(file)]);

  const ticket = await steps.start({ sha256, contentType: type, bytes: file.size });
  if (!ticket.ok) throw new Error(ticket.error);
  // Only what's missing: a stored video may still need its frames.
  const { urls } = ticket.data;
  if (urls.original) {
    onPhase("uploading", 0);
    await put(urls.original, file, type, (p) => onPhase("uploading", p));
  }
  await Promise.all([
    urls.poster ? put(urls.poster, details.poster, "image/jpeg") : null,
    urls.thumb ? put(urls.thumb, details.thumb, "image/jpeg") : null,
  ]);

  onPhase("saving");
  const done = await steps.complete(sha256, { width: details.width, height: details.height, durationSeconds: details.durationSeconds });
  if (!done.ok) throw new Error(done.error);
  return { media: done.data, details };
}
