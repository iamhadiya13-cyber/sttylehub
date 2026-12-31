// Cross-sections are in garment heights, measured down from the collar or waist.
// Each vertex carries a position, surface direction and front/back texture UV.
type Profile = [number, number][];
function sample(profile: Profile, y: number) {
  for (let i = 1; i < profile.length; i++) {
    const [end, b] = profile[i],
      [start, a] = profile[i - 1];
    if (y <= end) return a + ((b - a) * (y - start)) / (end - start);
  }
  return profile[profile.length - 1][1];
}
export function garmentMesh(prefix: string) {
  const shirt = prefix === "shirt-",
    long = prefix === "trousers-";
  const vertices: number[] = [],
    indices: number[] = [];
  // The collar and shoulders reach just past the photograph, whose own
  // outline then trims them, instead of squaring the neck off.
  const width: Profile = shirt
    ? [
        [0, 0.092],
        [0.05, 0.126],
        [0.08, 0.188],
        [0.12, 0.276],
        [0.15, 0.296],
        [0.2, 0.304],
        [0.23, 0.296],
        [0.3, 0.242],
        [0.5, 0.215],
        [0.8, 0.225],
        [1, 0.244],
      ]
    : long
      ? [
          [0, 0.137],
          [0.05, 0.14],
          [0.14, 0.165],
          [0.21, 0.172],
          [0.4, 0.17],
          [1, 0.174],
        ]
      : [
          [0, 0.288],
          [0.09, 0.3],
          [0.21, 0.35],
          [0.45, 0.41],
          [0.54, 0.45],
          [0.8, 0.47],
          [0.89, 0.44],
          [1, 0.448],
        ];
  const uv = shirt
    ? [186, 20, 359, 363, 185, 18, 360, 365]
    : long
      ? [121, 28, 503, 511, 121, 26, 504, 513]
      : [224, 40, 348, 345, 208, 36, 345, 347];
  // Build each half separately so the legs can separate below the rise.
  function surface(side: number, face: number, sleeve: boolean) {
    const start = vertices.length / 9,
      rows = 100,
      cols = 40;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      for (let k = 0; k <= cols; k++) {
        const a = k / cols;
        let y = t,
          x = 0,
          z = 0,
          nx = 0,
          nz = 0;
        if (sleeve) {
          y = 0.156 + 0.785 * t;
          const radius = sample(
            [
              [0, 0.003],
              [0.045, 0.053],
              [0.25, 0.071],
              [0.75, 0.065],
              [0.88, 0.068],
              [0.91, 0.054],
              [1, 0.054],
            ],
            t,
          );
          const centre = sample(
            [
              [0, 0.227],
              [0.12, 0.252],
              [0.5, 0.317],
              [0.8, 0.337],
              [1, 0.326],
            ],
            t,
          );
          nx = -Math.cos(a * Math.PI);
          nz = Math.sin(a * Math.PI);
          x = centre + radius * nx;
          z = radius * 1.36 * nz;
        } else if (shirt) {
          nx = Math.sin((a * Math.PI) / 2);
          nz = Math.cos((a * Math.PI) / 2);
          x = sample(width, y) * nx;
          z =
            sample(
              [
                [0, 0.075],
                [0.09, 0.097],
                [0.24, 0.145],
                [0.59, 0.124],
                [1, 0.14],
              ],
              y,
            ) * nz;
          y -= Math.pow(t, 8) * 0.061 * nx * nx;
        } else {
          const rise = long ? 0.3 : 0.59;
          const split = Math.max(0, Math.min(1, (t - rise + 0.14) / 0.14));
          const gap =
            Math.max(0, (t - rise) / (1 - rise)) * (long ? 0.014 : 0.035);
          const u = (1 - Math.cos(Math.PI * a)) / 2;
          x = gap + (sample(width, t) - gap) * u;
          nx = u - (1 - u) * split;
          nz = Math.sqrt(Math.max(0, 1 - nx * nx));
          z = (long ? 0.111 : 0.257) * (1 - 0.16 * split) * nz;
        }
        // Shallow vertical folds break up the outline under the moving light.
        z *=
          1 +
          0.024 * Math.sin(x * 95 + y * 3) +
          0.014 * Math.cos(x * 157 - y * 6);
        const tx = x * side;
        vertices.push(
          tx,
          0.5 - y,
          z * face,
          nx * side,
          nz * face,
          (uv[0] + tx * uv[2]) / (shirt ? 370 : long ? 240 : 418),
          (uv[1] + y * uv[3]) / (shirt ? 406 : long ? 570 : 418),
          (uv[4] - tx * uv[6]) / (shirt ? 370 : long ? 240 : 418),
          (uv[5] + y * uv[7]) / (shirt ? 406 : long ? 570 : 418),
        );
        if (j && k) {
          const d = start + j * (cols + 1) + k,
            b = d - cols - 1;
          indices.push(b - 1, b, d, d, d - 1, b - 1);
        }
      }
    }
  }
  for (const side of [-1, 1])
    for (const face of [-1, 1]) {
      surface(side, face, false);
      if (shirt) surface(side, face, true);
    }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}
