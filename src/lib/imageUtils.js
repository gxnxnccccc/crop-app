/**
 * Pure JavaScript utilities for aspect ratios, perspective/depth transform,
 * rotation, cropping, filename formatting, and ZIP export helpers.
 */

export const ASPECT_RATIOS = [
  { id: "ORIGINAL", label: "ORIGINAL", ratio: null },
  { id: "FREEFORM", label: "FREEFORM", ratio: null },
  { id: "SQUARE", label: "SQUARE", ratio: 1 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "5:4", label: "5:4", ratio: 5 / 4 },
  { id: "7:5", label: "7:5", ratio: 7 / 5 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "5:3", label: "5:3", ratio: 5 / 3 },
  { id: "3:2", label: "3:2", ratio: 3 / 2 },
];

export const FILENAME_PRESETS = [
  { label: "_cropped", template: "{name}_cropped" },
  { label: "_cropped_cartoon", template: "{name}_cropped_cartoon" },
  { label: "_loykratong", template: "{name}_loykratong" },
  { label: "_loykratong_cropped", template: "{name}_loykratong_cropped" },
  { label: "{name} (ต้นฉบับ)", template: "{name}" },
];

export function createDefaultEditState(width, height) {
  return {
    aspectRatio: "ORIGINAL",
    // Normalized crop rectangle relative to the transformed stage (0..1)
    crop: { x: 0, y: 0, w: 1, h: 1 },
    rotation: 0, // total degrees (-180..180 or multiples of 90 + fine)
    rotate90: 0, // 0, 90, 180, 270
    fineAngle: 0, // -45..45
    perspectiveV: 0, // -45..45 (vertical depth tilt)
    perspectiveH: 0, // -45..45 (horizontal depth tilt)
    flipH: false,
    flipV: false,
    // Optional custom output dimensions in pixels (null = auto from crop)
    outputWidth: "",
    outputHeight: "",
    lockOutputRatio: true,
    // Filename template override (null = use global template)
    filenameTemplate: null,
    // Original dimensions cached for reference
    origWidth: width,
    origHeight: height,
  };
}

/**
 * Checks whether an image has been modified from its default untouched state.
 */
export function isStateModified(edit) {
  if (!edit) return false;
  const cropChanged =
    Math.abs(edit.crop.x) > 0.002 ||
    Math.abs(edit.crop.y) > 0.002 ||
    Math.abs(edit.crop.w - 1) > 0.002 ||
    Math.abs(edit.crop.h - 1) > 0.002;
  return (
    cropChanged ||
    edit.aspectRatio !== "ORIGINAL" ||
    edit.rotate90 !== 0 ||
    edit.fineAngle !== 0 ||
    edit.perspectiveV !== 0 ||
    edit.perspectiveH !== 0 ||
    edit.flipH ||
    edit.flipV ||
    edit.outputWidth !== "" ||
    edit.outputHeight !== "" ||
    edit.filenameTemplate !== null
  );
}

/**
 * Strips the extension from a filename.
 */
export function getBaseName(filename) {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

/**
 * Formats an output filename using a template such as `{name}_cropped`.
 * Supported tokens: {name}, {index}, {n}
 */
export function formatOutputFilename(
  originalName,
  template,
  extension,
  index = 0
) {
  const base = getBaseName(originalName);
  const safeTemplate = (template || "{name}").trim() || "{name}";
  const resolved = safeTemplate
    .replaceAll("{name}", base)
    .replaceAll("{index}", String(index + 1))
    .replaceAll("{n}", String(index + 1).padStart(2, "0"));
  // Sanitize characters disallowed on Windows/macOS filesystems
  const sanitized = resolved.replace(/[<>:"/\\|?*]+/g, "_");
  const cleanExt = extension.startsWith(".") ? extension : `.${extension}`;
  return `${sanitized}${cleanExt}`;
}

/**
 * Deduplicates filenames inside a ZIP archive (adds _2, _3, etc. if needed).
 */
export function deduplicateFilename(filename, usedSet) {
  if (!usedSet.has(filename.toLowerCase())) {
    usedSet.add(filename.toLowerCase());
    return filename;
  }
  const lastDot = filename.lastIndexOf(".");
  const base = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  const ext = lastDot > 0 ? filename.slice(lastDot) : "";
  let counter = 2;
  while (usedSet.has(`${base}_${counter}${ext}`.toLowerCase())) {
    counter++;
  }
  const unique = `${base}_${counter}${ext}`;
  usedSet.add(unique.toLowerCase());
  return unique;
}

/**
 * Parses a 1-indexed range expression like "1, 3, 5-8" into sorted 0-indexed indices.
 */
export function parseSelectionRange(rangeStr, totalCount) {
  const indices = new Set();
  if (!rangeStr || !rangeStr.trim()) return [];
  const parts = rangeStr.split(/[\s,;]+/).filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [startRaw, endRaw] = part.split("-");
      const start = parseInt(startRaw, 10);
      const end = parseInt(endRaw, 10);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        const lo = Math.max(1, Math.min(start, end));
        const hi = Math.min(totalCount, Math.max(start, end));
        for (let i = lo; i <= hi; i++) {
          indices.add(i - 1);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= totalCount) {
        indices.add(num - 1);
      }
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Converts an array of 0-indexed numbers to a compact 1-indexed range string.
 * e.g. [0,1,2,4,6,7] -> "1-3, 5, 7-8"
 */
export function indicesToRangeString(indices) {
  if (!indices || indices.length === 0) return "";
  const sorted = Array.from(new Set(indices)).sort((a, b) => a - b);
  const ranges = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start + 1}` : `${start + 1}-${end + 1}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start + 1}` : `${start + 1}-${end + 1}`);
  return ranges.join(", ");
}

/**
 * Computes the target numeric aspect ratio (w/h) for a given aspectRatio ID
 * and the natural stage dimensions.
 */
export function getTargetAspectRatio(aspectId, stageW, stageH) {
  if (aspectId === "FREEFORM") return null;
  if (aspectId === "ORIGINAL") return stageW / stageH;
  const preset = ASPECT_RATIOS.find((r) => r.id === aspectId);
  return preset ? preset.ratio : null;
}

/**
 * Computes a centered crop rectangle (normalized 0..1) inside the stage
 * that matches the requested target aspect ratio (w/h in pixels).
 */
export function computeCenteredCrop(stageW, stageH, targetRatio) {
  if (!targetRatio || stageW <= 0 || stageH <= 0) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }
  const stageRatio = stageW / stageH;
  let w = 1;
  let h = 1;
  if (targetRatio > stageRatio) {
    // Crop vertically
    h = stageRatio / targetRatio;
  } else {
    // Crop horizontally
    w = targetRatio / stageRatio;
  }
  return {
    x: (1 - w) / 2,
    y: (1 - h) / 2,
    w,
    h,
  };
}

/**
 * Adjusts an existing crop rectangle to match a new aspect ratio while keeping its center.
 */
export function fitCropToRatio(crop, stageW, stageH, targetRatio) {
  if (!targetRatio || stageW <= 0 || stageH <= 0) return { ...crop };
  const centerX = crop.x + crop.w / 2;
  const centerY = crop.y + crop.h / 2;

  // Current crop dimensions in pixels
  const curPxW = crop.w * stageW;
  const curPxH = crop.h * stageH;
  const area = Math.max(curPxW * curPxH, stageW * stageH * 0.04);

  let newPxW = Math.sqrt(area * targetRatio);
  let newPxH = newPxW / targetRatio;

  if (newPxW > stageW) {
    newPxW = stageW;
    newPxH = newPxW / targetRatio;
  }
  if (newPxH > stageH) {
    newPxH = stageH;
    newPxW = newPxH * targetRatio;
  }

  const w = Math.max(0.05, Math.min(1, newPxW / stageW));
  const h = Math.max(0.05, Math.min(1, newPxH / stageH));
  const x = Math.max(0, Math.min(1 - w, centerX - w / 2));
  const y = Math.max(0, Math.min(1 - h, centerY - h / 2));

  return { x, y, w, h };
}

/**
 * Computes the stage dimensions after 90-degree rotation.
 */
export function getStageDimensions(naturalW, naturalH, rotate90) {
  const norm = ((rotate90 % 360) + 360) % 360;
  if (norm === 90 || norm === 270) {
    return { w: naturalH, h: naturalW };
  }
  return { w: naturalW, h: naturalH };
}

/**
 * Projects a normalized quad corner (u, v in [0, 1]) with vertical & horizontal
 * perspective depth tilt onto destination coordinates (x, y).
 *
 * Uses a clean 3D plane rotation model so depth feels genuinely natural.
 */
function projectCorner3D(u, v, width, height, pV, pH) {
  // Center coordinates in [-0.5, 0.5]
  const cx = u - 0.5;
  const cy = v - 0.5;

  const angleX = (pV * Math.PI) / 180; // tilt around X axis (vertical depth)
  const angleY = (pH * Math.PI) / 180; // tilt around Y axis (horizontal depth)

  // Scale to pixel space
  let x = cx * width;
  let y = cy * height;
  let z = 0;

  // Rotate around X axis (vertical perspective)
  const cosX = Math.cos(angleX);
  const sinX = Math.sin(angleX);
  const y1 = y * cosX - z * sinX;
  const z1 = y * sinX + z * cosX;

  // Rotate around Y axis (horizontal perspective)
  const cosY = Math.cos(angleY);
  const sinY = Math.sin(angleY);
  const x2 = x * cosY + z1 * sinY;
  const z2 = -x * sinY + z1 * cosY;

  // Camera focal length relative to image size
  const focal = Math.max(width, height) * 1.45;
  const scale = focal / (focal + z2);

  return {
    x: x2 * scale + width / 2,
    y: y1 * scale + height / 2,
  };
}

/**
 * Solves a 3x3 homography matrix mapping 4 source points to 4 destination points
 * using Gaussian elimination.
 */
function computeHomography(src, dst) {
  const A = [];
  const b = [];

  for (let i = 0; i < 4; i++) {
    const { x: sx, y: sy } = src[i];
    const { x: dx, y: dy } = dst[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  // Gaussian elimination with partial pivoting
  const n = 8;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) {
        maxRow = k;
      }
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [b[i], b[maxRow]] = [b[maxRow], b[i]];

    const pivot = A[i][i];
    if (Math.abs(pivot) < 1e-12) return null;

    for (let k = i + 1; k < n; k++) {
      const factor = A[k][i] / pivot;
      for (let j = i; j < n; j++) {
        A[k][j] -= factor * A[i][j];
      }
      b[k] -= factor * b[i];
    }
  }

  const h = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i];
    for (let j = i + 1; j < n; j++) {
      sum -= A[i][j] * h[j];
    }
    h[i] = sum / A[i][i];
  }

  return [...h, 1];
}

/**
 * Draws an affine-mapped triangle from `srcCanvas` onto `ctx`.
 */
function drawTexturedTriangle(
  ctx,
  srcCanvas,
  sx0,
  sy0,
  sx1,
  sy1,
  sx2,
  sy2,
  dx0,
  dy0,
  dx1,
  dy1,
  dx2,
  dy2
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx0, dy0);
  ctx.lineTo(dx1, dy1);
  ctx.lineTo(dx2, dy2);
  ctx.closePath();
  ctx.clip();

  const denom = sx0 * (sy2 - sy1) - sx1 * sy2 + sx2 * sy1 + (sx1 - sx2) * sy0;
  if (Math.abs(denom) < 1e-6) {
    ctx.restore();
    return;
  }

  const m11 =
    -(sy0 * (dx2 - dx1) - sy1 * dx2 + sy2 * dx1 + (sy1 - sy2) * dx0) / denom;
  const m12 =
    (sy1 * dy2 + sy0 * (dy1 - dy2) - sy2 * dy1 + (sy2 - sy1) * dy0) / denom;
  const m21 =
    (sx0 * (dx2 - dx1) - sx1 * dx2 + sx2 * dx1 + (sx1 - sx2) * dx0) / denom;
  const m22 =
    -(sx1 * dy2 + sx0 * (dy1 - dy2) - sx2 * dy1 + (sx2 - sx1) * dy0) / denom;
  const dx =
    (sx0 * (sy2 * dx1 - sy1 * dx2) +
      sy0 * (sx1 * dx2 - sx2 * dx1) +
      (sx2 * sy1 - sx1 * sy2) * dx0) /
    denom;
  const dy =
    (sx0 * (sy2 * dy1 - sy1 * dy2) +
      sy0 * (sx1 * dy2 - sx2 * dy1) +
      (sx2 * sy1 - sx1 * sy2) * dy0) /
    denom;

  ctx.transform(m11, m12, m21, m22, dx, dy);
  ctx.drawImage(srcCanvas, 0, 0);
  ctx.restore();
}

/**
 * Draws the transformed image (rotate90, flip, fineAngle, perspectiveV, perspectiveH)
 * onto `targetCanvas` sized to `stageW x stageH` (scaled by `scale`).
 *
 * When `highQuality` is true and perspective is non-zero, uses a true inverse
 * homography pixel-sampling pass for razor-sharp output on export.
 */
export function renderTransformedStage(
  img,
  targetCanvas,
  edit,
  { maxDim = null, backgroundColor = null, highQuality = false } = {}
) {
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  const { w: baseStageW, h: baseStageH } = getStageDimensions(
    naturalW,
    naturalH,
    edit.rotate90 || 0
  );

  let scale = 1;
  if (maxDim && Math.max(baseStageW, baseStageH) > maxDim) {
    scale = maxDim / Math.max(baseStageW, baseStageH);
  }

  const stageW = Math.max(1, Math.round(baseStageW * scale));
  const stageH = Math.max(1, Math.round(baseStageH * scale));

  targetCanvas.width = stageW;
  targetCanvas.height = stageH;
  const ctx = targetCanvas.getContext("2d");

  if (backgroundColor) {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, stageW, stageH);
  } else {
    ctx.clearRect(0, 0, stageW, stageH);
  }

  const pV = edit.perspectiveV || 0;
  const pH = edit.perspectiveH || 0;
  const fineAngle = edit.fineAngle || 0;
  const rotate90 = ((edit.rotate90 || 0) % 360 + 360) % 360;
  const flipH = Boolean(edit.flipH);
  const flipV = Boolean(edit.flipV);

  // First draw rotate90 + flip + fineAngle onto an intermediate canvas
  const hasPerspective = Math.abs(pV) > 0.05 || Math.abs(pH) > 0.05;
  const drawSimple = (destCtx) => {
    destCtx.save();
    destCtx.translate(stageW / 2, stageH / 2);
    if (fineAngle !== 0) {
      destCtx.rotate((fineAngle * Math.PI) / 180);
    }
    destCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    destCtx.rotate((rotate90 * Math.PI) / 180);
    const drawW = naturalW * scale;
    const drawH = naturalH * scale;
    destCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    destCtx.restore();
  };

  if (!hasPerspective) {
    drawSimple(ctx);
    return { stageW, stageH, baseStageW, baseStageH };
  }

  // Create intermediate canvas holding rotated+flipped image
  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = stageW;
  srcCanvas.height = stageH;
  const srcCtx = srcCanvas.getContext("2d");
  drawSimple(srcCtx);

  // Project the 4 corners using 3D perspective tilt
  const dstCorners = [
    projectCorner3D(0, 0, stageW, stageH, pV, pH), // TL
    projectCorner3D(1, 0, stageW, stageH, pV, pH), // TR
    projectCorner3D(1, 1, stageW, stageH, pV, pH), // BR
    projectCorner3D(0, 1, stageW, stageH, pV, pH), // BL
  ];

  // Auto-fit projected quad slightly inside stage so edges stay nicely framed
  const minX = Math.min(...dstCorners.map((p) => p.x));
  const maxX = Math.max(...dstCorners.map((p) => p.x));
  const minY = Math.min(...dstCorners.map((p) => p.y));
  const maxY = Math.max(...dstCorners.map((p) => p.y));
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const fitScale = Math.min(
    1,
    stageW / Math.max(1, spanX),
    stageH / Math.max(1, spanY)
  );
  const adjustedDst = dstCorners.map((p) => ({
    x: (p.x - stageW / 2) * fitScale + stageW / 2,
    y: (p.y - stageH / 2) * fitScale + stageH / 2,
  }));

  const srcCorners = [
    { x: 0, y: 0 },
    { x: stageW, y: 0 },
    { x: stageW, y: stageH },
    { x: 0, y: stageH },
  ];

  if (highQuality && stageW * stageH <= 6_000_000) {
    // True inverse homography with bilinear interpolation for export quality
    const Hinv = computeHomography(adjustedDst, srcCorners);
    if (Hinv) {
      const srcData = srcCtx.getImageData(0, 0, stageW, stageH);
      const dstData = ctx.getImageData(0, 0, stageW, stageH);
      const s = srcData.data;
      const d = dstData.data;

      const x0 = Math.max(0, Math.floor(Math.min(...adjustedDst.map((p) => p.x))));
      const x1 = Math.min(stageW - 1, Math.ceil(Math.max(...adjustedDst.map((p) => p.x))));
      const y0 = Math.max(0, Math.floor(Math.min(...adjustedDst.map((p) => p.y))));
      const y1 = Math.min(stageH - 1, Math.ceil(Math.max(...adjustedDst.map((p) => p.y))));

      const [h0, h1, h2, h3, h4, h5, h6, h7] = Hinv;

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const w = h6 * x + h7 * y + 1;
          if (Math.abs(w) < 1e-6) continue;
          const sx = (h0 * x + h1 * y + h2) / w;
          const sy = (h3 * x + h4 * y + h5) / w;
          if (sx < 0 || sx > stageW - 1 || sy < 0 || sy > stageH - 1) continue;

          const ix = Math.floor(sx);
          const iy = Math.floor(sy);
          const fx = sx - ix;
          const fy = sy - iy;
          const ix1 = Math.min(stageW - 1, ix + 1);
          const iy1 = Math.min(stageH - 1, iy + 1);

          const i00 = (iy * stageW + ix) * 4;
          const i10 = (iy * stageW + ix1) * 4;
          const i01 = (iy1 * stageW + ix) * 4;
          const i11 = (iy1 * stageW + ix1) * 4;

          const w00 = (1 - fx) * (1 - fy);
          const w10 = fx * (1 - fy);
          const w01 = (1 - fx) * fy;
          const w11 = fx * fy;

          const di = (y * stageW + x) * 4;
          const sa = s[i00 + 3] * w00 + s[i10 + 3] * w10 + s[i01 + 3] * w01 + s[i11 + 3] * w11;
          if (sa <= 0) continue;

          const sr = s[i00] * w00 + s[i10] * w10 + s[i01] * w01 + s[i11] * w11;
          const sg = s[i00 + 1] * w00 + s[i10 + 1] * w10 + s[i01 + 1] * w01 + s[i11 + 1] * w11;
          const sb = s[i00 + 2] * w00 + s[i10 + 2] * w10 + s[i01 + 2] * w01 + s[i11 + 2] * w11;

          const alpha = sa / 255;
          const invA = 1 - alpha;
          d[di] = Math.round(sr * alpha + d[di] * invA);
          d[di + 1] = Math.round(sg * alpha + d[di + 1] * invA);
          d[di + 2] = Math.round(sb * alpha + d[di + 2] * invA);
          d[di + 3] = Math.round(sa + d[di + 3] * invA);
        }
      }
      ctx.putImageData(dstData, 0, 0);
      return { stageW, stageH, baseStageW, baseStageH };
    }
  }

  // Fast perspective-correct subdivided mesh for real-time preview
  const H = computeHomography(srcCorners, adjustedDst);
  const steps = highQuality ? 28 : 16;
  const projectPt = (u, v) => {
    const sx = u * stageW;
    const sy = v * stageH;
    if (H) {
      const w = H[6] * sx + H[7] * sy + 1;
      return {
        x: (H[0] * sx + H[1] * sy + H[2]) / w,
        y: (H[3] * sx + H[4] * sy + H[5]) / w,
      };
    }
    return projectCorner3D(u, v, stageW, stageH, pV, pH);
  };

  for (let iy = 0; iy < steps; iy++) {
    const v0 = iy / steps;
    const v1 = (iy + 1) / steps;
    for (let ix = 0; ix < steps; ix++) {
      const u0 = ix / steps;
      const u1 = (ix + 1) / steps;

      const p00 = projectPt(u0, v0);
      const p10 = projectPt(u1, v0);
      const p11 = projectPt(u1, v1);
      const p01 = projectPt(u0, v1);

      const s00x = u0 * stageW;
      const s00y = v0 * stageH;
      const s10x = u1 * stageW;
      const s10y = v0 * stageH;
      const s11x = u1 * stageW;
      const s11y = v1 * stageH;
      const s01x = u0 * stageW;
      const s01y = v1 * stageH;

      drawTexturedTriangle(
        ctx,
        srcCanvas,
        s00x,
        s00y,
        s10x,
        s10y,
        s11x,
        s11y,
        p00.x,
        p00.y,
        p10.x,
        p10.y,
        p11.x,
        p11.y
      );
      drawTexturedTriangle(
        ctx,
        srcCanvas,
        s00x,
        s00y,
        s11x,
        s11y,
        s01x,
        s01y,
        p00.x,
        p00.y,
        p11.x,
        p11.y,
        p01.x,
        p01.y
      );
    }
  }

  return { stageW, stageH, baseStageW, baseStageH };
}

/**
 * Loads an HTMLImageElement from an object URL.
 */
export function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Exports a single image item with its edit state to a Blob (.jpg or .png).
 */
export async function exportCroppedBlob(
  item,
  { format = "jpg", quality = 0.92 } = {}
) {
  const img = await loadImageElement(item.url);
  const edit = item.edit;
  const isJpg = format === "jpg" || format === "jpeg";

  const stageCanvas = document.createElement("canvas");
  const { stageW, stageH } = renderTransformedStage(img, stageCanvas, edit, {
    maxDim: null,
    backgroundColor: isJpg ? "#ffffff" : null,
    highQuality: true,
  });

  const cropX = Math.max(0, Math.round(edit.crop.x * stageW));
  const cropY = Math.max(0, Math.round(edit.crop.y * stageH));
  const cropW = Math.max(1, Math.min(stageW - cropX, Math.round(edit.crop.w * stageW)));
  const cropH = Math.max(1, Math.min(stageH - cropY, Math.round(edit.crop.h * stageH)));

  let outW = cropW;
  let outH = cropH;
  const reqW = parseInt(edit.outputWidth, 10);
  const reqH = parseInt(edit.outputHeight, 10);

  if (!Number.isNaN(reqW) && reqW > 0 && !Number.isNaN(reqH) && reqH > 0) {
    outW = reqW;
    outH = reqH;
  } else if (!Number.isNaN(reqW) && reqW > 0) {
    outW = reqW;
    outH = Math.max(1, Math.round((reqW * cropH) / cropW));
  } else if (!Number.isNaN(reqH) && reqH > 0) {
    outH = reqH;
    outW = Math.max(1, Math.round((reqH * cropW) / cropH));
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d");

  if (isJpg) {
    outCtx.fillStyle = "#ffffff";
    outCtx.fillRect(0, 0, outW, outH);
  }

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(stageCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

  const mimeType = isJpg ? "image/jpeg" : "image/png";
  const blob = await new Promise((resolve) =>
    outCanvas.toBlob(resolve, mimeType, isJpg ? quality : undefined)
  );
  return blob;
}
