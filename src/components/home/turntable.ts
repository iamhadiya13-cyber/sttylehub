import { profileMesh } from "./profile-mesh";

const vertex = `
attribute vec3 position;
attribute vec2 normal, front, back, rightUV, leftUV;
uniform vec2 rotation, scale, pivot;
uniform float sway;

varying vec2 uvFront,uvBack,uvSide,uvOther;
varying float visibility;
varying float facing, light;
void main(){
 vec2 side=vec2(rotation.x,rotation.y);
 vec2 depth=vec2(-rotation.y,rotation.x);
 // The shoulder leads each turn. The lower fabric follows a little later.
 float drape = 1.-smoothstep(-.5,.36,position.y);
 float lag = sway * drape;
 vec2 clothPosition = mat2(cos(lag),sin(lag),-sin(lag),cos(lag))*position.xz;
 float z=dot(clothPosition,depth);
 vec2 projected=vec2(dot(clothPosition,side),position.y+z*.035);
 gl_Position=vec4((projected-pivot)*scale,-z,1.-z*.095);
 uvFront=front;uvBack=back;
 facing=normal.y;
 visibility=dot(mat2(cos(lag),sin(lag),-sin(lag),cos(lag))*normal,depth);
 uvSide=rightUV;uvOther=leftUV;
 light=.85+.17*max(0.,dot(normal,depth*.87-side*.5))+.08*max(0.,dot(normal,side));
}`;
const fragment = `
precision highp float;
uniform vec2 texel, backTexel;
uniform float cutout;
uniform sampler2D outsideFront,outsideBack,profileView,otherView;
uniform float direction;
varying vec2 uvFront,uvBack,uvSide,uvOther;
varying float visibility;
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
// Sample neighbouring fibres at native texture resolution.
vec4 crisp(sampler2D tex, vec2 uv,vec2 texelSize){
 vec4 c=cloth(tex,uv);
 vec3 soft=.25*(tap(tex,uv+vec2(texelSize.x,0.),c.rgb)+tap(tex,uv-vec2(texelSize.x,0.),c.rgb)
  +tap(tex,uv+vec2(0.,texelSize.y),c.rgb)+tap(tex,uv-vec2(0.,texelSize.y),c.rgb));
 return vec4(clamp(c.rgb+.34*(c.rgb-soft),0.,1.),c.a);
}
void main(){
 if(visibility<-.06)discard;
 vec4 cut=mix(crisp(outsideBack,uvBack,backTexel),crisp(outsideFront,uvFront,texel),smoothstep(-.18,.18,facing));
 vec4 seam=mix(texture2D(otherView,uvOther),texture2D(profileView,uvSide),direction);
 // Anchor each cardinal view to its own photograph, wrapping around the
 // far edge first so fast turns do not dissolve through a double silhouette.
 float sideWeight=1.-smoothstep(.34,.96,abs(facing));
 float blend=mix(sideWeight,1.-cutout,abs(2.*cutout-1.));
 blend=mix(blend,1.-cutout,.28);
 vec3 rgb=mix(cut.rgb,seam.rgb,blend*seam.a);
 float alpha=smoothstep(.24,.68,mix(cut.a,seam.a,blend));
 if(alpha<.3) discard;
 cut.rgb=rgb;
 gl_FragColor=vec4(cut.rgb*light*alpha,alpha);
}`;

const aspect = (prefix: string) =>
  prefix === "trousers-"
    ? 0.4
    : prefix === "shirt-"
      ? 0.84
      : prefix === "cap"
        ? 1.68
        : prefix
          ? 1.12
          : 0.96;
// Pixels per garment height, and the garment's width, in a w by h frame.
export function garmentUnit(prefix: string, w: number, h: number) {
  const size = 0.955 * Math.min(h, w / aspect(prefix));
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
  gl.uniform2f(
    gl.getUniformLocation(program, "backTexel"),
    1 / images[2].naturalWidth,
    1 / images[2].naturalHeight,
  );
  const sway = gl.getUniformLocation(program, "sway");
  const direction = gl.getUniformLocation(program, "direction");
  gl.enable(gl.DEPTH_TEST);
  const { vertices, indices } = profileMesh(images);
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
  for (const name of [
    "position",
    "normal",
    "front",
    "back",
    "rightUV",
    "leftUV",
  ]) {
    const attr = gl.getAttribLocation(program, name),
      size = name === "position" ? 3 : 2;
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, size, gl.FLOAT, false, 52, offset);
    offset += size * 4;
  }
  [images[0], images[2], images[1], images[3]].forEach((image, i) => {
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
      gl.getUniformLocation(
        program,
        ["outsideFront", "outsideBack", "profileView", "otherView"][i],
      ),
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
      for (let i = 0; i < vertices.length; i += 13) {
        if (vertices[i + 2] <= 0) continue;
        const d = (vertices[i] - x) ** 2 + (vertices[i + 1] - y) ** 2;
        if (d < best) {
          best = d;
          z = vertices[i + 2];
        }
      }
      return z;
    },
    draw(
      angle: number,
      x: number,
      y: number,
      zoom: number,
      stretch: number,
      lag: number,
    ) {
      gl.uniform1f(sway, lag);
      const dpr = Math.min(2.5, Math.max(1.5, window.devicePixelRatio));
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
      const square = Math.cos(angle) ** 2;
      gl.uniform1f(direction, Math.sin(angle) > 0 ? 1 : 0);
      gl.uniform1f(cutout, Math.max(0, Math.min(1, square)));
      gl.uniform2f(rotation, Math.cos(angle), Math.sin(angle));
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
