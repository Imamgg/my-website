"use client";

export type DockIconKind =
  | "home"
  | "about"
  | "projects"
  | "gallery"
  | "experience"
  | "contact"
  | "certificates"
  | "sun"
  | "moon";

export interface DockSlot {
  id: string;
  label: string;
  icon: DockIconKind;
  dividerBefore?: boolean;
}

const VERT_SHADER = `#version 300 es
precision highp float;

in vec2 a_pos;
out vec2 v_uv;

void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Vertical WebGL2 convex SDF refraction + RGB chromatic dispersion shader
const FRAG_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;
uniform vec2 u_res;
uniform vec2 u_center;      // lens center in pixel coords (y-up)
uniform vec2 u_halfSize;    // dynamic half-width & half-height (px)
uniform float u_scale;      // DPR-adjusted responsive scale
uniform float u_speed;      // normalized vertical speed [0..1]
uniform float u_press;      // tactile click pulse [0..1]
uniform float u_isDark;     // 0.0 light, 1.0 dark

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 gradVerticalCapsule(vec2 p, float halfLen) {
  vec2 q = vec2(p.x, p.y - clamp(p.y, -halfLen, halfLen));
  float len = length(q);
  return len > 1e-4 ? q / len : vec2(1.0, 0.0);
}

vec4 sampleScene(vec2 uv) {
  vec2 clamped = clamp(uv, 0.001, 0.999);
  vec4 base = texture(u_tex, clamped);

  vec2 px = clamped * u_res;
  float dist = length(px - u_center);
  float glowR = 88.0 * u_scale;
  float glow = exp(-(dist * dist) / max(glowR * glowR * 0.55, 1.0));

  vec3 sky = vec3(0.220, 0.741, 0.973);
  if (base.a > 0.001) {
    vec3 rgb = base.rgb / base.a;
    float lum = dot(rgb, vec3(0.299, 0.587, 0.114));
    float strokeProtect = mix(smoothstep(0.15, 0.82, lum), 1.0 - smoothstep(0.45, 0.92, lum), u_isDark);
    float boost = mix(0.16, 0.22, u_isDark) * glow * strokeProtect;
    rgb = mix(rgb, sky, boost);
    base.rgb = rgb * base.a;
  }
  return base;
}

void main() {
  vec2 px = v_uv * u_res;
  vec4 bg = sampleScene(v_uv);

  vec2 hs = u_halfSize * (1.0 + u_press * 0.055);
  float r = min(hs.x, hs.y);
  float halfLen = max(hs.y - r, 0.0);
  vec2 p = px - u_center;
  float d = sdRoundedBox(p, hs, r);

  // Soft multi-layer offset shadow outside the lens
  float speedBoost = 1.0 + u_speed * 0.35;
  vec2 shadowOff = vec2(2.0 * u_scale * speedBoost, -7.0 * u_scale * speedBoost);
  float dShadow = sdRoundedBox(p - shadowOff, hs * 0.98, r * 0.98);
  float softShadow = exp(-max(dShadow, 0.0) / (15.0 * u_scale * speedBoost)) * mix(0.24, 0.42, u_isDark);

  vec2 contactOff = vec2(0.8 * u_scale, -2.5 * u_scale);
  float dContact = sdRoundedBox(p - contactOff, hs * 0.96, r * 0.96);
  float contactShadow = exp(-max(dContact, 0.0) / (4.5 * u_scale)) * mix(0.18, 0.32, u_isDark);

  vec3 shadowTint = mix(vec3(0.42, 0.55, 0.72), vec3(0.02, 0.06, 0.14), u_isDark);
  float shadowA = clamp(softShadow + contactShadow, 0.0, 0.65);

  float halo = exp(-max(d, 0.0) / (24.0 * u_scale)) * mix(0.15, 0.22, u_isDark);
  vec3 haloCol = vec3(0.220, 0.741, 0.973);

  vec4 outside = bg;
  if (shadowA > 0.001) {
    vec4 sh = vec4(shadowTint * shadowA, shadowA);
    outside = sh + outside * (1.0 - sh.a);
    outside = mix(outside, bg, 0.45);
  }
  if (halo > 0.001) {
    vec4 ha = vec4(haloCol * halo, halo * 0.55);
    outside = outside + ha * (1.0 - outside.a * 0.4);
  }

  float lensMask = 1.0 - smoothstep(-1.1, 1.1, d);
  if (lensMask <= 0.001) {
    fragColor = outside;
    return;
  }

  // === Convex SDF Refraction & RGB Chromatic Dispersion ===
  vec2 grad = gradVerticalCapsule(p, halfLen);
  float edgeT = clamp(1.0 + d / max(r * 0.76, 1.0), 0.0, 1.0);

  vec2 rimDisp = -grad * pow(edgeT, 2.05) * (24.0 * u_scale) / u_res;
  vec2 magDisp = -p * 0.125 / u_res;
  vec2 totalDisp = rimDisp + magDisp;

  // Prismatic RGB chromatic dispersion (1.12 / 1.00 / 0.88 split)
  vec4 sR = sampleScene(v_uv + totalDisp * 1.12);
  vec4 sG = sampleScene(v_uv + totalDisp * 1.00);
  vec4 sB = sampleScene(v_uv + totalDisp * 0.88);

  vec3 glassBase = mix(vec3(0.96, 0.985, 1.0), vec3(0.08, 0.10, 0.14), u_isDark);
  vec3 refracted = vec3(
    sR.r + glassBase.r * (1.0 - sR.a),
    sG.g + glassBase.g * (1.0 - sG.a),
    sB.b + glassBase.b * (1.0 - sB.a)
  );

  // Internal sky-blue lower-rim caustic
  float lowerMask = smoothstep(-0.2, 0.9, -grad.y) * pow(edgeT, 1.8);
  vec3 causticCol = vec3(0.22, 0.74, 0.97);
  refracted += causticCol * lowerMask * mix(0.28, 0.34, u_isDark);

  // Top-left diagonal crystal sheen
  vec2 normP = p / max(r, 1.0);
  float sheenBand = smoothstep(0.65, -0.35, dot(normP, normalize(vec2(0.55, -0.83))));
  float sheenCore = pow(max(0.0, 1.0 - length(normP - vec2(-0.28, 0.34)) * 0.95), 2.2);
  float topSheen = (sheenBand * 0.10 + sheenCore * 0.24) * (1.0 - edgeT * 0.35);
  refracted += vec3(0.98, 0.99, 1.0) * topSheen * mix(0.95, 0.55, u_isDark);

  // Dual-direction Fresnel rim highlights (white top-left + sky-blue bottom-right)
  float fresnel = pow(edgeT, 3.2);
  float dirTL = clamp(dot(grad, normalize(vec2(-0.62, 0.78))), 0.0, 1.0);
  float dirBR = clamp(dot(grad, normalize(vec2(0.62, -0.78))), 0.0, 1.0);

  refracted += vec3(0.99, 0.995, 1.0) * fresnel * (0.28 + 0.65 * dirTL) * mix(0.95, 0.72, u_isDark);
  refracted += vec3(0.22, 0.74, 0.97) * fresnel * (0.20 + 0.58 * dirBR) * mix(0.85, 0.95, u_isDark);

  // Crisp outer glass contour stroke
  float contour = smoothstep(-2.1 * u_scale, -0.3 * u_scale, d) * (1.0 - smoothstep(-0.1, 0.9, d));
  vec3 contourCol = mix(vec3(1.0, 1.0, 1.0), vec3(0.65, 0.85, 1.0), 0.35);
  refracted = mix(refracted, contourCol, contour * mix(0.62, 0.50, u_isDark));

  float glassAlpha = mix(0.84, 0.96, edgeT);
  vec4 lensPremul = vec4(refracted * glassAlpha, glassAlpha);

  fragColor = mix(outside, lensPremul, lensMask);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vsSource: string,
  fsSource: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawVectorIcon(
  ctx: CanvasRenderingContext2D,
  kind: DockIconKind,
  cx: number,
  cy: number,
  r: number,
  strokeColor: string,
  fillCutout: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = Math.max(1.55, r * 0.175);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (kind) {
    case "home": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.05);
      ctx.lineTo(0, -r * 0.82);
      ctx.lineTo(r * 0.82, -r * 0.05);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.12);
      ctx.lineTo(-r * 0.62, r * 0.72);
      ctx.lineTo(r * 0.62, r * 0.72);
      ctx.lineTo(r * 0.62, -r * 0.12);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.22, r * 0.72);
      ctx.lineTo(-r * 0.22, r * 0.24);
      ctx.lineTo(r * 0.22, r * 0.24);
      ctx.lineTo(r * 0.22, r * 0.72);
      ctx.stroke();
      break;
    }

    case "about": {
      ctx.beginPath();
      ctx.arc(0, -r * 0.34, r * 0.34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, r * 0.86, r * 0.66, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }

    case "projects": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(r * 0.84, -r * 0.32);
      ctx.lineTo(0, r * 0.12);
      ctx.lineTo(-r * 0.84, -r * 0.32);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.84, r * 0.08);
      ctx.lineTo(0, r * 0.52);
      ctx.lineTo(r * 0.84, r * 0.08);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.84, r * 0.44);
      ctx.lineTo(0, r * 0.86);
      ctx.lineTo(r * 0.84, r * 0.44);
      ctx.stroke();
      break;
    }

    case "gallery": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.82);
      ctx.quadraticCurveTo(0, 0, r * 0.82, 0);
      ctx.quadraticCurveTo(0, 0, 0, r * 0.82);
      ctx.quadraticCurveTo(0, 0, -r * 0.82, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r * 0.82);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.62, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "experience": {
      drawRoundedRectPath(ctx, -r * 0.8, -r * 0.32, r * 1.6, r * 1.08, r * 0.22);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 0.32);
      ctx.lineTo(-r * 0.34, -r * 0.62);
      ctx.quadraticCurveTo(-r * 0.34, -r * 0.74, -r * 0.2, -r * 0.74);
      ctx.lineTo(r * 0.2, -r * 0.74);
      ctx.quadraticCurveTo(r * 0.34, -r * 0.74, r * 0.34, -r * 0.62);
      ctx.lineTo(r * 0.34, -r * 0.32);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.8, r * 0.14);
      ctx.lineTo(r * 0.8, r * 0.14);
      ctx.stroke();
      break;
    }

    case "contact": {
      drawRoundedRectPath(ctx, -r * 0.84, -r * 0.56, r * 1.68, r * 1.14, r * 0.2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.74, -r * 0.44);
      ctx.lineTo(0, r * 0.14);
      ctx.lineTo(r * 0.74, -r * 0.44);
      ctx.stroke();
      break;
    }

    case "certificates": {
      ctx.beginPath();
      ctx.arc(0, -r * 0.22, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.26, r * 0.22);
      ctx.lineTo(-r * 0.42, r * 0.86);
      ctx.lineTo(0, r * 0.66);
      ctx.lineTo(r * 0.42, r * 0.86);
      ctx.lineTo(r * 0.26, r * 0.22);
      ctx.stroke();
      break;
    }

    case "sun": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = fillCutout;
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58);
        ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        ctx.stroke();
      }
      break;
    }

    case "moon": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0.35 * Math.PI, 1.85 * Math.PI, false);
      ctx.quadraticCurveTo(
        r * 0.08,
        -r * 0.06,
        Math.cos(0.35 * Math.PI) * r * 0.66,
        Math.sin(0.35 * Math.PI) * r * 0.66
      );
      ctx.closePath();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export class MotionLiquidDockEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private buf: WebGLBuffer | null = null;
  private tex: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  private slots: DockSlot[];
  private isDark: boolean;
  private activeIndex = 0;

  // CSS pixel geometry (vertical tray)
  private canvasW = 1;
  private canvasH = 1;
  private trayX = 0;
  private trayY = 0;
  private trayW = 60;
  private trayH = 1;
  private pad = 28;
  private dpr = 1;
  private slotCentersY: number[] = [];

  // Damped vertical lens physics (CSS Y top-down)
  private curY = 0;
  private curVel = 0;
  private pointerActive = false;
  private manualY = 0;
  private pressPulse = 0;

  private rafId: number | null = null;
  private lastTime = 0;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    slots: DockSlot[],
    isDark: boolean,
    activeIndex: number,
    onSupportChange?: (supported: boolean) => void
  ) {
    this.canvas = canvas;
    this.slots = slots;
    this.isDark = isDark;
    this.activeIndex = activeIndex;

    const ok = this.initGL();
    onSupportChange?.(ok);

    if (ok) {
      this.resize();
      this.curY = this.slotCentersY[activeIndex] ?? this.canvasH * 0.5;
      this.manualY = this.curY;
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
  }

  private initGL(): boolean {
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    if (!gl) return false;
    this.gl = gl;

    this.program = createProgram(gl, VERT_SHADER, FRAG_SHADER);
    if (!this.program) return false;

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(this.program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    for (const name of [
      "u_tex",
      "u_res",
      "u_center",
      "u_halfSize",
      "u_scale",
      "u_speed",
      "u_press",
      "u_isDark",
    ]) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }

    this.tex = gl.createTexture();
    return true;
  }

  public setConfig(slots: DockSlot[], isDark: boolean, activeIndex: number) {
    const needsRebake =
      this.isDark !== isDark ||
      this.activeIndex !== activeIndex ||
      this.slots.length !== slots.length ||
      this.slots.some((s, i) => s.icon !== slots[i]?.icon);

    this.slots = slots;
    this.isDark = isDark;
    this.activeIndex = activeIndex;

    if (needsRebake && this.gl) {
      this.bakeBackdrop();
    }
  }

  public setPointerY(localY: number | null) {
    if (localY === null) {
      this.pointerActive = false;
      return;
    }
    this.pointerActive = true;
    const minY = this.slotCentersY[0] ?? this.trayY + 24;
    const maxY =
      this.slotCentersY[this.slotCentersY.length - 1] ??
      this.trayY + this.trayH - 24;
    this.manualY = Math.max(minY, Math.min(maxY, localY));
  }

  public triggerPress() {
    this.pressPulse = 1.0;
  }

  public resize() {
    if (!this.gl) return;
    const w = this.canvas.clientWidth || this.canvas.getBoundingClientRect().width;
    const h = this.canvas.clientHeight || this.canvas.getBoundingClientRect().height;
    this.canvasW = Math.max(1, w);
    this.canvasH = Math.max(1, h);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.canvasW * this.dpr);
    this.canvas.height = Math.round(this.canvasH * this.dpr);

    this.pad = 28;
    this.trayX = this.pad;
    this.trayY = this.pad;
    this.trayW = Math.max(1, this.canvasW - this.pad * 2);
    this.trayH = Math.max(1, this.canvasH - this.pad * 2);

    const innerPadY = Math.min(14, this.trayH * 0.035);
    const usableH = Math.max(1, this.trayH - innerPadY * 2);
    const step = usableH / Math.max(1, this.slots.length);

    this.slotCentersY = this.slots.map(
      (_, i) => this.trayY + innerPadY + step * (i + 0.5)
    );

    if (!this.pointerActive && this.slotCentersY[this.activeIndex] !== undefined) {
      this.curY = this.slotCentersY[this.activeIndex];
    }

    this.bakeBackdrop();
  }

  private bakeBackdrop() {
    const gl = this.gl;
    if (!gl || !this.tex) return;

    const wPx = Math.max(1, this.canvas.width);
    const hPx = Math.max(1, this.canvas.height);

    const off = document.createElement("canvas");
    off.width = wPx;
    off.height = hPx;
    const ctx = off.getContext("2d");
    if (!ctx) return;

    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.canvasW, this.canvasH);

    // 1. Frosted vertical capsule tray
    const trayR = this.trayW * 0.5;
    drawRoundedRectPath(
      ctx,
      this.trayX,
      this.trayY,
      this.trayW,
      this.trayH,
      trayR
    );

    ctx.fillStyle = this.isDark
      ? "rgba(22, 24, 32, 0.72)"
      : "rgba(255, 255, 255, 0.74)";
    ctx.fill();

    ctx.strokeStyle = this.isDark
      ? "rgba(255, 255, 255, 0.14)"
      : "rgba(11, 12, 16, 0.09)";
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // 2. Monochrome crisp vector icons + horizontal divider + left active dot
    const cx = this.trayX + this.trayW * 0.5;
    const iconR = Math.min(11, this.trayW * 0.19);
    const iconStroke = this.isDark ? "#f4f6fb" : "#0b0c10";
    const activeStroke = this.isDark ? "#38bdf8" : "#0284c7";
    const cutoutFill = this.isDark ? "#161820" : "#ffffff";

    this.slots.forEach((slot, i) => {
      const cy = this.slotCentersY[i];
      if (cy === undefined) return;

      if (slot.dividerBefore && i > 0) {
        const prevCy = this.slotCentersY[i - 1];
        const divY = (prevCy + cy) * 0.5;
        ctx.save();
        ctx.strokeStyle = this.isDark
          ? "rgba(255, 255, 255, 0.14)"
          : "rgba(11, 12, 16, 0.11)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - this.trayW * 0.24, divY);
        ctx.lineTo(cx + this.trayW * 0.24, divY);
        ctx.stroke();
        ctx.restore();
      }

      const isActive = i === this.activeIndex;
      drawVectorIcon(
        ctx,
        slot.icon,
        cx,
        cy,
        iconR,
        isActive ? activeStroke : iconStroke,
        cutoutFill
      );

      // Tiny active indicator dot on the inner-left side of the active icon
      if (isActive) {
        ctx.save();
        ctx.fillStyle = activeStroke;
        ctx.beginPath();
        ctx.arc(this.trayX + 8, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private loop = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    this.stepPhysics(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private stepPhysics(dt: number) {
    const restY = this.slotCentersY[this.activeIndex] ?? this.canvasH * 0.5;
    const targetY = this.pointerActive ? this.manualY : restY;

    const alpha = 1 - Math.exp(-16.0 * dt);
    const prevY = this.curY;
    this.curY += (targetY - this.curY) * alpha;

    const instVel = dt > 0.0001 ? (this.curY - prevY) / dt : 0;
    const velAlpha = 1 - Math.exp(-14.0 * dt);
    this.curVel += (instVel - this.curVel) * velAlpha;

    if (this.pressPulse > 0.001) {
      this.pressPulse *= Math.exp(-12.0 * dt);
    } else {
      this.pressPulse = 0;
    }
  }

  private render() {
    const gl = this.gl;
    if (!gl || !this.program || !this.tex) return;

    const wPx = this.canvas.width;
    const hPx = this.canvas.height;

    // Velocity-based vertical stretch (+22% height, -7% width)
    const normSpeed = Math.min(1.0, Math.abs(this.curVel) / 720);
    const baseLensR = this.trayW * 0.445;
    const halfW = baseLensR * 0.985 * (1.0 - 0.07 * normSpeed) * this.dpr;
    const halfH = baseLensR * (1.0 + 0.22 * normSpeed) * this.dpr;

    const centerX = (this.trayX + this.trayW * 0.5) * this.dpr;
    // WebGL y=0 is bottom; curY is top-down CSS pixel space
    const centerY = (this.canvasH - this.curY) * this.dpr;

    gl.viewport(0, 0, wPx, hPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(this.uniforms.u_tex, 0);
    gl.uniform2f(this.uniforms.u_res, wPx, hPx);
    gl.uniform2f(this.uniforms.u_center, centerX, centerY);
    gl.uniform2f(this.uniforms.u_halfSize, halfW, halfH);
    gl.uniform1f(this.uniforms.u_scale, this.dpr * (this.trayW / 84));
    gl.uniform1f(this.uniforms.u_speed, normSpeed);
    gl.uniform1f(this.uniforms.u_press, this.pressPulse);
    gl.uniform1f(this.uniforms.u_isDark, this.isDark ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  public destroy() {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const gl = this.gl;
    if (!gl) return;
    if (this.tex) gl.deleteTexture(this.tex);
    if (this.buf) gl.deleteBuffer(this.buf);
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.program) gl.deleteProgram(this.program);
  }
}
