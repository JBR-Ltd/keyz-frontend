// src/lib/api/tours/panoramas.ts

import type { Panorama } from "@/lib/types/tour";
import { tourRequest } from "./utils";

// === Helpers

// Vercel rejects request bodies over 4.5MB before they reach the API, and
// Safari reports that dropped connection only as "Load failed"
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
// iOS Safari refuses to draw a canvas larger than about 16.7 million pixels
const MAX_CANVAS_PIXELS = 12_000_000;
const JPEG_QUALITIES = [0.85, 0.75, 0.65, 0.55];
const TOO_LARGE_MESSAGE =
  "This panorama is too large to upload. Retake it, or pick a smaller copy.";

function canvasToJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality);
  });
}

type DecodedImage = ImageBitmap | HTMLImageElement;

// iOS can fail createImageBitmap on a very wide panorama, but an <img> still
// decodes it, so that is the fallback
async function decodeImage(file: File): Promise<DecodedImage | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (bitmap) return bitmap;

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shrinkPanorama(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES) return file;

  const image = await decodeImage(file);
  if (!image) throw new Error(TOO_LARGE_MESSAGE);

  const width =
    image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height =
    image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  let scale = Math.min(1, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));

  try {
    // Each pass shrinks the image further until a quality fits under the cap
    for (let pass = 0; pass < 3; pass += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas
        .getContext("2d")
        ?.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of JPEG_QUALITIES) {
        const blob = await canvasToJpeg(canvas, quality);
        if (blob && blob.size <= MAX_UPLOAD_BYTES) {
          return new File([blob], name, { type: "image/jpeg" });
        }
      }

      scale *= 0.7;
    }
  } finally {
    if (!(image instanceof HTMLImageElement)) image.close();
  }

  throw new Error(TOO_LARGE_MESSAGE);
}

// === Requests

/**
 * Uploads a swept panorama. The multipart body is forwarded as raw bytes by
 * the proxy, so the boundary and image data survive the hop to Java. The
 * server validates with the Python service, uploads via StorageService, then
 * sets the room READY — the client never touches status.
 */
export async function uploadPanorama(
  roomId: number,
  file: File,
): Promise<Panorama> {
  const upload = await shrinkPanorama(file);
  const formData = new FormData();
  formData.append("file", upload, upload.name);

  try {
    return await tourRequest<Panorama>(`/api/tours/rooms/${roomId}/panoramas`, {
      method: "POST",
      body: formData,
    });
  } catch (error) {
    // fetch throws a TypeError ("Load failed" in Safari) when no reply came back
    if (error instanceof TypeError) {
      throw new Error(
        "The upload did not go through. Check your connection and try again.",
      );
    }
    throw error;
  }
}

/**
 * Wakes the image check service, which sleeps when idle, so it is ready by the
 * time a panorama is uploaded. A failure only means the first check is slower.
 */
export async function wakeImageCheck(): Promise<void> {
  await tourRequest<null>("/api/tours/validator/wake", {
    method: "POST",
  }).catch(() => undefined);
}

export async function getPanoramasForRoom(roomId: number): Promise<Panorama[]> {
  return tourRequest<Panorama[]>(`/api/tours/rooms/${roomId}/panoramas`);
}

/** Remove one panorama. If it was the last, the room reverts to EMPTY. */
export async function deletePanorama(panoramaId: number): Promise<void> {
  await tourRequest<null>(`/api/tours/panoramas/${panoramaId}`, {
    method: "DELETE",
  });
}

/** Promote a panorama to be the room's display image. */
export async function setPrimaryPanorama(panoramaId: number): Promise<void> {
  await tourRequest<null>(`/api/tours/panoramas/${panoramaId}/primary`, {
    method: "PATCH",
  });
}
