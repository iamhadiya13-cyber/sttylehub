// Reconstruct horizontal cross sections from the four orthographic silhouettes.
// Only the outline is sampled at reduced resolution. The GPU keeps the originals.
const rows = 192;
function outline(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.height = 384;
  canvas.width = Math.round(
    (canvas.height * image.naturalWidth) / image.naturalHeight,
  );
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const edges = Array.from({ length: height }, (_, y) => {
    let l = width,
      r = 0;
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 140) {
        l = Math.min(x, l);
        r = x + 1;
      }
    }
    return { l, r };
  });
  const valid = edges.map(({ l, r }) => r - l > 4);
  const top = valid.indexOf(true),
    bottom = valid.lastIndexOf(true);
  if (top < 0 || bottom <= top) throw new Error("Empty garment texture");
  const centre =
    (Math.min(...edges.map((e) => e.l)) + Math.max(...edges.map((e) => e.r))) /
    2;
  const size = bottom - top + 1;
  return Array.from({ length: rows + 1 }, (_, j) => {
    const y = top + (j / rows) * (bottom - top);
    const band = edges
      .slice(
        Math.max(top, Math.round(y) - 2),
        Math.min(bottom + 1, Math.round(y) + 3),
      )
      .filter((e) => e.r > e.l);
    const l = band.length
      ? band.reduce((s, e) => s + e.l, 0) / band.length
      : centre;
    const r = band.length
      ? band.reduce((s, e) => s + e.r, 0) / band.length
      : centre;
    return {
      u: centre / width,
      v: (y + 0.5) / height,
      span: size / width,
      radius: (r - l) / 2 / size,
      offset: ((l + r) / 2 - centre) / size,
    };
  });
}

export function profileMesh(images: HTMLImageElement[]) {
  const [front, right, back, left] = images.map(outline);
  const vertices: number[] = [],
    indices: number[] = [];
  const cols = 128;
  for (let j = 0; j <= rows; j++) {
    const f = front[j],
      b = back[j],
      r = right[j],
      l = left[j];
    for (let i = 0; i <= cols; i++) {
      const angle = (i * Math.PI * 2) / cols;
      const x = Math.sin(angle),
        z = Math.cos(angle);
      // Project in garment coordinates. A cuff or a curved hem can end
      // abruptly, so never stretch the last few occupied pixels across a row.
      const halfWidth = Math.max(
        f.radius + Math.abs(f.offset),
        b.radius + Math.abs(b.offset),
      );
      const halfDepth = Math.max(
        r.radius + Math.abs(r.offset),
        l.radius + Math.abs(l.offset),
      );
      const dx = x * halfWidth;
      const dz = z * halfDepth;
      const fold =
        0.012 * Math.sin(12 * angle + j * 0.026) +
        0.006 * Math.cos(21 * angle - j * 0.044);
      vertices.push(
        dx,
        0.5 - j / rows,
        dz * (1 + fold),
        x,
        z,
        f.u + dx * f.span,
        f.v,
        b.u - dx * b.span,
        b.v,
        r.u + dz * r.span,
        r.v,
        l.u + (images[1].src === images[3].src ? dz : -dz) * l.span,
        l.v,
      );
      if (i && j) {
        const d = j * (cols + 1) + i,
          a = d - cols - 1;
        indices.push(a - 1, a, d, d, d - 1, a - 1);
      }
    }
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}
