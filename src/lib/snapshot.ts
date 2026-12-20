/**
 * Captures a compressed JPEG snapshot from an active HTMLVideoElement.
 * Keeps size well below Firestore's 1MB document limit (~30-70KB).
 */
export function captureVideoSnapshot(
  video: HTMLVideoElement | null,
  mirror = false
): string {
  const canvas = document.createElement("canvas");
  const maxWidth = 640;

  if (video && video.videoWidth > 0 && video.videoHeight > 0) {
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const width = Math.max(160, Math.round(video.videoWidth * scale));
    const height = Math.max(120, Math.round(video.videoHeight * scale));
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      if (mirror) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, width, height);

      let dataUrl = canvas.toDataURL("image/jpeg", 0.68);
      if (dataUrl.length > 180_000) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.45);
      }
      return dataUrl;
    }
  }

  // Fallback placeholder image if camera track wasn't available
  canvas.width = 480;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("الكاميرا غير متاحة", canvas.width / 2, canvas.height / 2);
  }
  return canvas.toDataURL("image/jpeg", 0.6);
}
