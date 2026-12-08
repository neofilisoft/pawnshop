export const LIGHT = `
uniform vec3 uAmb; uniform vec3 uSunC; uniform vec3 uSunD; uniform int uN; uniform vec4 uLP[8]; uniform vec3 uLC[8];
uniform sampler2D uHT; uniform vec2 uHS; uniform float uShOn;
float hAt(vec2 xz) { ivec2 t = ivec2(floor(xz)); if (t.x < 0 || t.y < 0 || t.x >= int(uHS.x) || t.y >= int(uHS.y)) return -2.0; return texelFetch(uHT, t, 0).r; }
/** Soft visibility from p toward q by marching the terrain height field (walls and props shadow every light). */
float vis(vec3 p, vec3 q, int steps) {
  if (uShOn < 0.5) return 1.0;
  float o = 0.0;
  for (int i = 1; i <= 12; i++) {
    if (i > steps) break;
    float t = float(i) / float(steps + 1); vec3 s = mix(p, q, t * t * 0.6 + t * 0.4);
    o = max(o, hAt(s.xz) - s.y);
  }
  return 1.0 - smoothstep(0.03, 0.55, o);
}
vec3 lightAt(vec3 p, vec3 n, float sunK) {
  vec3 po = p + n * 0.14;
  vec3 L = uAmb * (0.78 + 0.22 * n.y);
  float nd = max(dot(n, uSunD), 0.0);
  if (nd > 0.0 && dot(uSunC, vec3(1.0)) > 0.05) nd *= vis(po, po + uSunD * 14.0, 12);
  L += uSunC * nd * sunK;
  for (int i = 0; i < 8; i++) {
    if (i >= uN) break;
    vec3 d = uLP[i].xyz - p; float l = length(d);
    float a = clamp(1.0 - l / uLP[i].w, 0.0, 1.0); a *= a;
    if (a > 0.003) a *= vis(po, uLP[i].xyz, 8);
    L += uLC[i] * a * (0.35 + 0.65 * max(dot(n, d / max(l, 0.001)), 0.0));
  }
  return L;
}`;

export const TERRAIN_VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aE;
uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec3 vC; out float vE;
void main() { vP = aP; vN = aN; vC = aC; vE = aE; gl_Position = uVP * vec4(aP, 1.0); }`;

export const TERRAIN_FS = `
in vec3 vP; in vec3 vN; in vec3 vC; in float vE; uniform vec3 uCam; uniform vec3 uFog; uniform vec2 uFogR; uniform float uT; out vec4 o;
${LIGHT}
void main() {
  vec3 c = vC * lightAt(vP, normalize(vN), 1.0);
  float pulse = 1.0 + 0.35 * sin(uT * 2.0 + vP.x * 1.7 + vP.z * 1.3) + 0.2 * sin(uT * 3.3 - vP.x * 0.9 + vP.z * 2.1);
  c = mix(c, vC * 1.8 * mix(1.0, pulse, step(0.5, vE) ), min(vE, 1.0));
  o = vec4(mix(c, uFog, smoothstep(uFogR.x, uFogR.y, length(vP - uCam))), 1.0);
}`;

export const SPRITE_VS = `
uniform mat4 uVP; uniform vec3 uPos; uniform vec2 uSize; uniform vec3 uRight; uniform vec4 uUV; uniform float uFlip; uniform int uShadow;
out vec2 vUV; out vec3 vP; out float vS;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 c = q * 2.0 - 1.0; vec3 w;
  if (uShadow == 1) {
    vec3 f = vec3(-uRight.z, 0.0, uRight.x);
    w = uPos + uRight * c.x * uSize.x * 0.5 + f * c.y * uSize.x * 0.35 + vec3(0.0, 0.02, 0.0);
    vUV = q;
  } else {
    w = uPos + uRight * c.x * uSize.x * 0.5 + vec3(0.0, q.y * uSize.y, 0.0);
    vUV = vec2(mix(uUV.x, uUV.z, uFlip > 0.5 ? 1.0 - q.x : q.x), mix(uUV.w, uUV.y, q.y));
  }
  vP = w; vS = float(uShadow);
  gl_Position = uVP * vec4(w, 1.0);
}`;

export const SPRITE_FS = `
in vec2 vUV; in vec3 vP; in float vS; uniform sampler2D uTex; uniform float uEmit; uniform vec3 uTint;
uniform vec3 uCam; uniform vec3 uFog; uniform vec2 uFogR; out vec4 o;
${LIGHT}
void main() {
  if (vS > 0.5) { float r = length(vUV * 2.0 - 1.0); o = vec4(0.0, 0.0, 0.0, 0.4 * (1.0 - smoothstep(0.35, 1.0, r))); return; }
  vec4 t = texture(uTex, vUV); if (t.a < 0.5) discard;
  vec3 n = normalize(normalize(uCam - vP) * 0.7 + vec3(0.0, 0.6, 0.0));
  vec3 c = mix(t.rgb * uTint * lightAt(vP, n, 0.8), t.rgb * 1.7, uEmit);
  o = vec4(mix(c, uFog, smoothstep(uFogR.x, uFogR.y, length(vP - uCam))), 1.0);
}`;

export const FULL_VS = `
out vec2 vUV;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

export const BRIGHT_FS = `
in vec2 vUV; uniform sampler2D uTex; uniform float uTh; out vec4 o;
void main() { vec3 c = texture(uTex, vUV).rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); o = vec4(c * smoothstep(uTh, uTh + 0.25, l), 1.0); }`;

export const BLUR_FS = `
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uDir; out vec4 o;
void main() {
  vec3 s = texture(uTex, vUV).rgb * 0.227;
  float w[4] = float[4](0.1946, 0.1216, 0.054, 0.0162);
  for (int i = 0; i < 4; i++) { vec2 d = uDir * float(i + 1); s += (texture(uTex, vUV + d).rgb + texture(uTex, vUV - d).rgb) * w[i]; }
  o = vec4(s, 1.0);
}`;

export const PARTICLE_VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec3 aS;
uniform mat4 uVP; uniform vec3 uRight; out vec2 vUV; out vec4 vC; out vec2 vS;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); vec2 c = q * 2.0 - 1.0;
  float st = aS.y > 1.5 && aS.y < 2.5 ? 1.7 : 1.0;
  vec3 w = aP + uRight * c.x * aS.x + vec3(0.0, c.y * aS.x * st, 0.0);
  vUV = c; vC = aC; vS = aS.yz; gl_Position = uVP * vec4(w, 1.0);
}`;
export const PARTICLE_FS = `
in vec2 vUV; in vec4 vC; in vec2 vS; out vec4 o;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vUV); if (r > 1.0) discard; float a; vec3 col = vC.rgb;
  if (vS.x < 0.5) a = exp(-r * r * 3.2);
  else if (vS.x < 1.5) { float n = vn(vUV * 2.5 + vS.y * 17.0) * 0.6 + vn(vUV * 5.0 + vS.y * 9.0) * 0.4; a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9); col *= 0.75 + 0.5 * n; }
  else if (vS.x < 2.5) { a = 1.0 - smoothstep(0.5, 0.95, r); col += 0.35 * pow(max(1.0 - length(vUV - vec2(-0.3, 0.35)) * 1.6, 0.0), 2.0); }
  else { a = pow(max(1.0 - r, 0.0), 2.2); col = mix(col, vec3(1.0), a * 0.6); }
  o = vec4(col, a * vC.a);
}`;
export const COMPOSITE_FS = `
in vec2 vUV; uniform sampler2D uScene; uniform sampler2D uBloom; uniform sampler2D uDepth; uniform vec2 uRes;
uniform float uNear; uniform float uFar; uniform float uFocus; uniform float uAp; uniform float uMaxB; uniform float uBlades; uniform float uRing; uniform float uBoost;
uniform float uBloomK; uniform float uVig; uniform int uDof; uniform vec3 uTint; uniform vec3 uFlash; uniform float uAO; uniform float uFilm; out vec4 o;
float lin(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
float coc(vec2 uv) { float z = lin(texture(uDepth, uv).r); return min(uMaxB, uAp * 40.0 * abs(z - uFocus) / z) * (uRes.y / 1080.0); }
float ssao(vec2 uv) {
  float z0 = lin(texture(uDepth, uv).r); if (z0 > 90.0) return 1.0;
  float rad = 0.55 * (uRes.y / 1080.0) * 60.0 / max(z0, 4.0) * 10.0, occ = 0.0;
  for (int i = 0; i < 10; i++) {
    float fi = float(i), a = fi * 2.39996 + z0, r = sqrt((fi + 0.5) / 10.0) * rad;
    vec2 s = uv + vec2(cos(a), sin(a)) * r / uRes; float z1 = lin(texture(uDepth, s).r), dz = z0 - z1;
    occ += step(0.06, dz) * (1.0 - smoothstep(0.6, 2.2, dz));
  }
  return 1.0 - uAO * occ / 10.0;
}
void main() {
  vec3 c = texture(uScene, vUV).rgb;
  if (uAO > 0.0) c *= ssao(vUV);
  if (uDof == 1) {
    float cc = coc(vUV);
    if (cc > 0.6) {
      vec3 acc = c; float ws = 1.0;
      for (int i = 0; i < 40; i++) {
        float fi = float(i), r = sqrt((fi + 0.5) / 40.0), a = fi * 2.39996, rr = r;
        if (uBlades > 2.5) { float sec = 6.28318 / uBlades; rr *= cos(3.14159 / uBlades) / cos(mod(a, sec) - sec * 0.5); }
        vec2 off = vec2(cos(a), sin(a)) * rr * cc; vec2 uv = vUV + off / uRes;
        vec3 s = texture(uScene, uv).rgb; float w = clamp(coc(uv) - length(off) + 1.0, 0.0, 1.0);
        w *= (1.0 + uRing * r * r * 2.0) * (1.0 + uBoost * pow(dot(s, vec3(0.3, 0.59, 0.11)), 3.0));
        acc += s * w; ws += w;
      }
      c = acc / ws;
    }
  }
  c += texture(uBloom, vUV).rgb * uBloomK;
  float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.15) * uTint;
  if (uFilm > 0.0) { vec3 x = c * 0.9; vec3 f = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); c = mix(c, f * 1.04, uFilm); }
  c += uFlash;
  vec2 d = vUV - 0.5; c *= 1.0 - uVig * dot(d, d) * 2.2;
  o = vec4(c, 1.0);
}`;
