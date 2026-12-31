import { garmentMesh } from "./garment-model";

const vertex = `
attribute vec3 position;
attribute vec2 normal, front, back;
uniform vec2 rotation, scale, pivot;
varying vec2 uvFront,uvBack;
varying float facing, light;
void main(){
 vec2 side=vec2(rotation.x,rotation.y);
 vec2 depth=vec2(-rotation.y,rotation.x);
 float z=dot(position.xz,depth);
 gl_Position=vec4(vec2(dot(position.xz,side),position.y)-pivot, -z,1.); gl_Position.xy*=scale;
 uvFront=front;uvBack=back;
 facing=normal.y;
 light=.85+.17*max(0.,dot(normal,depth*.87-side*.5))+.08*max(0.,dot(normal,side));
}`;
const fragment = `
precision highp float;
uniform vec2 texel;
uniform float cutout;
uniform sampler2D outsideFront,outsideBack;
varying vec2 uvFront,uvBack;
varying float facing,light;
// Cloth colour, with the photograph's own coverage kept in alpha.
vec4 cloth(sampler2D tex, vec2 uv){
 vec4 c=texture2D(tex,uv);
 float cover=c.a;
 if(c.a<.65) c=texture2D(tex,uv+vec2(.027,0.));
 if(c.a<.65) c=texture2D(tex,uv-vec2(.036,0.));
 if(c.a<.65) c=texture2D(tex,vec2(.36,.45));
 return vec4(c.rgb,cover);
}
vec3 tap(sampler2D tex, vec2 uv, vec3 base){
 vec4 c=texture2D(tex,uv);
 return c.a<.65?base:c.rgb;
}
// The photographs are small, so restore the edge contrast lost in enlarging them.
vec4 crisp(sampler2D tex, vec2 uv){
 vec4 c=cloth(tex,uv);
 vec3 soft=.25*(tap(tex,uv+vec2(texel.x,0.),c.rgb)+tap(tex,uv-vec2(texel.x,0.),c.rgb)
  +tap(tex,uv+vec2(0.,texel.y),c.rgb)+tap(tex,uv-vec2(0.,texel.y),c.rgb));
 return vec4(clamp(c.rgb+.7*(c.rgb-soft),0.,1.),c.a);
}
void main(){
 vec4 cut=mix(crisp(outsideBack,uvBack),crisp(outsideFront,uvFront),smoothstep(-.18,.18,facing));
 // Seen square on, the photograph's outline shapes the collar, shoulders and hems.
 float alpha=mix(1.,smoothstep(.3,.7,cut.a),cutout);
 if(alpha<.02) discard;
 gl_FragColor=vec4(cut.rgb*light*alpha,alpha);
}`;

const aspect = (prefix: string) =>
  prefix === "trousers-" ? 0.37 : prefix ? 0.83 : 0.96;
// Pixels per garment height, and the garment's width, in a w by h frame.
export function garmentUnit(prefix: string, w: number, h: number) {
  const size = 0.98 * Math.min(h, w / aspect(prefix));
  return { size, width: size * aspect(prefix) };
}

export function makeTurntable(
  canvas: HTMLCanvasElement,
  prefix: string,
  images: HTMLImageElement[],
) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
  if (!gl) return;
  const program = gl.createProgram()!;
  const buffers: WebGLBuffer[] = [],
    textures: WebGLTexture[] = [];
  function dispose() {
    buffers.forEach((b) => gl!.deleteBuffer(b));
    textures.forEach((t) => gl!.deleteTexture(t));
    gl!.deleteProgram(program);
  }
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return;
  }
  gl.useProgram(program);
  gl.uniform2f(
    gl.getUniformLocation(program, "texel"),
    1 / images[0].naturalWidth,
    1 / images[0].naturalHeight,
  );
  gl.enable(gl.DEPTH_TEST);
  const { vertices, indices } = garmentMesh(prefix);
  for (const [target, data] of [
    [gl.ARRAY_BUFFER, vertices],
    [gl.ELEMENT_ARRAY_BUFFER, indices],
  ] as const) {
    const buffer = gl.createBuffer()!;
    buffers.push(buffer);
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, gl.STATIC_DRAW);
  }
  let offset = 0;
  for (const name of ["position", "normal", "front", "back"]) {
    const attr = gl.getAttribLocation(program, name),
      size = name === "position" ? 3 : 2;
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, size, gl.FLOAT, false, 36, offset);
    offset += size * 4;
  }
  images.forEach((image, i) => {
    const texture = gl.createTexture()!;
    textures.push(texture);
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(
      gl.getUniformLocation(program, i ? "outsideBack" : "outsideFront"),
      i,
    );
  });
  const pivot = gl.getUniformLocation(program, "pivot"),
    cutout = gl.getUniformLocation(program, "cutout");
  const scale = gl.getUniformLocation(program, "scale"),
    rotation = gl.getUniformLocation(program, "rotation");
  return {
    dispose,
    // Depth of the front surface nearest a point on the garment.
    depth(x: number, y: number) {
      let best = Infinity,
        z = 0;
      for (let i = 0; i < vertices.length; i += 9) {
        if (vertices[i + 2] <= 0) continue;
        const d = (vertices[i] - x) ** 2 + (vertices[i + 1] - y) ** 2;
        if (d < best) {
          best = d;
          z = vertices[i + 2];
        }
      }
      return z;
    },
    draw(angle: number, x: number, y: number, zoom: number, stretch: number) {
      const dpr = Math.min(2, window.devicePixelRatio);
      const w = Math.round(canvas.clientWidth * dpr),
        h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const size = 2 * zoom * garmentUnit(prefix, w, h).size;
      gl.uniform2f(
        scale,
        (size * (1 - stretch)) / w,
        (size * (1 + stretch)) / h,
      );
      gl.uniform2f(pivot, x, y);
      // Side on, the mesh fills in what the flat photograph cannot show.
      const square = (Math.abs(Math.cos(angle)) - 0.55) / 0.35;
      gl.uniform1f(cutout, Math.max(0, Math.min(1, square)));
      gl.uniform2f(rotation, Math.cos(angle), Math.sin(angle));
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
