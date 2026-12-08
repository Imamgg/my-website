"use client";

export interface LiquidCarouselItem {
  id: string;
  image: string;
  title: string;
  subtitle: string;
}

export interface LiquidCarouselCallbacks {
  onActiveChange: (index: number) => void;
  onZoomChange: (zoomed: boolean) => void;
  onLiftChange: (lift: number) => void;
  onHoverCursorChange: (cursor: "grab" | "grabbing" | "zoom-in" | "zoom-out") => void;
  onReadyChange?: (supported: boolean) => void;
}

interface CardTexture {
  texture: WebGLTexture | null;
  aspect: number;
  placeholder: [number, number, number];
  ready: number;
  loadedAt: number | null;
}

interface RenderCard {
  index: number;
  rel: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  shift: number;
  alpha: number;
  zoomBlend: number;
}

const CARD_VERTEX_SHADER = `#version 300 es
precision highp float;

in vec2 aPos;
out vec2 vUv;

uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uSize;

void main() {
  vUv = aPos;
  vec2 px = uCenter + (aPos - 0.5) * uSize;
  vec2 ndc = (px / uResolution) * 2.0 - 1.0;
  // Flip Y so uCenter.y=0 is top in CSS pixel space
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const CARD_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uRadius;
uniform float uImgAspect;
uniform float uShift;
uniform float uReady;
uniform float uAlpha;
uniform float uZoomBlend;
uniform float uIsDark;
uniform vec3 uPlaceholder;

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 halfSize = uSize * 0.5;
  vec2 p = (vUv - 0.5) * uSize;
  float r = min(uRadius, min(halfSize.x, halfSize.y));
  float dist = sdRoundedBox(p, halfSize, r);

  float mask = 1.0 - smoothstep(-0.85, 0.85, dist);
  if (mask <= 0.001) discard;

  // Cover-fit UVs with subtle 1.06x crop & horizontal parallax (relaxing to 1.0 when zoomed)
  float cardAspect = uSize.x / max(uSize.y, 1.0);
  vec2 uv = vUv - 0.5;
  float coverZoom = mix(1.06, 1.0, uZoomBlend);

  if (cardAspect > uImgAspect) {
    uv.y *= (uImgAspect / cardAspect);
  } else {
    uv.x *= (cardAspect / uImgAspect);
  }

  uv /= coverZoom;
  uv.x += uShift * 0.032 * (1.0 - uZoomBlend);
  uv += 0.5;

  vec3 texColor = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;
  vec3 color = mix(uPlaceholder, texColor, uReady);

  // Subtle 1px crisp frame border for definition on both light & dark surfaces
  float borderMask = smoothstep(-2.0, -0.5, dist) * (1.0 - smoothstep(-0.3, 0.6, dist));
  vec3 borderCol = mix(vec3(0.08, 0.09, 0.12), vec3(1.0, 1.0, 1.0), uIsDark);
  float borderStrength = mix(0.11, 0.14, uIsDark);
  color = mix(color, borderCol, borderMask * borderStrength);

  float finalAlpha = mask * uAlpha;
  outColor = vec4(color * finalAlpha, finalAlpha);
}
`;

const POST_VERTEX_SHADER = `#version 300 es
precision highp float;

in vec2 aPos;
out vec2 vUv;

void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const POST_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uScene;
uniform vec2 uResolution;
uniform float uStrength;
uniform float uDispersion;

// Quintic smootherstep for organic lens falloff
float quintic(float t) {
  t = clamp(t, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

// Smooth spectral weights for 12-sample chromatic dispersion
vec3 spectrumWeight(float t) {
  float r = smoothstep(0.0, 0.45, 1.0 - t);
  float g = 1.0 - abs(t - 0.5) * 2.0;
  float b = smoothstep(0.0, 0.45, t);
  return vec3(r, max(g, 0.0), b);
}

void main() {
  vec2 uv = vUv;
  float strength = clamp(uStrength, 0.0, 1.0);

  if (strength < 0.001) {
    outColor = texture(uScene, uv);
    return;
  }

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 c = uv - 0.5;

  // Responsive lens width so the entire center card (all 4 corners) stays flat & crisp
  float lensW = mix(0.70, 0.88, clamp((aspect - 0.7) / 1.4, 0.0, 1.0));
  float lensH = 1.24;

  // Rotated central superellipse (~60 deg): keeps top-left & bottom-right calm
  // while curving bottom-left downward and top-right upward into an S-curve
  float angle = 1.047; // 60 degrees
  float cs = cos(angle);
  float sn = sin(angle);
  vec2 p = vec2(c.x * aspect, c.y);
  vec2 rot = vec2(p.x * cs + p.y * sn, -p.x * sn + p.y * cs);

  vec2 norm = vec2(rot.x / (lensW * 0.5 * aspect * 0.68), rot.y / (lensH * 0.5));
  float ellipseDist = length(norm);

  // Inner flat lens zone -> smooth outer S-curve falloff
  float ramp = quintic((ellipseDist - 0.88) / 0.82);
  float bendMask = ramp * strength;

  if (bendMask < 0.0005) {
    outColor = texture(uScene, uv);
    return;
  }

  // Smooth opposing S-curve twist: left bends down (+sampleY), right bends up (-sampleY)
  float side = tanh(c.x * 5.2);
  float bendY = -side * bendMask * 0.24;
  float bendX = side * bendMask * abs(c.y) * 0.036;
  vec2 baseDisp = vec2(bendX, bendY);

  // Subtle 12-sample RGB chromatic dispersion along outer warped edges
  float dispAmt = uDispersion * bendMask * 0.022;
  vec3 accRgb = vec3(0.0);
  float accAlpha = 0.0;
  vec3 weightSum = vec3(0.0);

  const int SAMPLES = 12;
  for (int i = 0; i < SAMPLES; i++) {
    float t = float(i) / float(SAMPLES - 1);
    float offset = (t - 0.5) * 2.0;
    vec2 sampleUv = uv + baseDisp + normalize(baseDisp + vec2(0.0001)) * (offset * dispAmt);

    vec4 s = vec4(0.0);
    if (sampleUv.x >= 0.0 && sampleUv.x <= 1.0 && sampleUv.y >= 0.0 && sampleUv.y <= 1.0) {
      s = texture(uScene, sampleUv);
    }

    vec3 w = spectrumWeight(t);
    accRgb += s.rgb * w;
    weightSum += w;
    accAlpha += s.a;
  }

  vec3 finalRgb = accRgb / max(weightSum, vec3(0.0001));
  float finalAlpha = accAlpha / float(SAMPLES);

  outColor = vec4(finalRgb, finalAlpha);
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

function sampleAverageColor(img: HTMLImageElement): [number, number, number] {
  try {
    const c = document.createElement("canvas");
    c.width = 8;
    c.height = 8;
    const ctx = c.getContext("2d");
    if (!ctx) return [0.5, 0.5, 0.55];
    ctx.drawImage(img, 0, 0, 8, 8);
    const data = ctx.getImageData(0, 0, 8, 8).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const count = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    return [r / (count * 255), g / (count * 255), b / (count * 255)];
  } catch {
    return [0.5, 0.5, 0.55];
  }
}

export class LiquidCarouselEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private items: LiquidCarouselItem[];
  private callbacks: LiquidCarouselCallbacks;

  private cardProgram: WebGLProgram | null = null;
  private postProgram: WebGLProgram | null = null;
  private cardVao: WebGLVertexArrayObject | null = null;
  private postVao: WebGLVertexArrayObject | null = null;
  private cardBuf: WebGLBuffer | null = null;
  private postBuf: WebGLBuffer | null = null;

  private fbo: WebGLFramebuffer | null = null;
  private fboTex: WebGLTexture | null = null;
  private fallbackTex: WebGLTexture | null = null;

  private textures: CardTexture[] = [];

  // Uniform locations
  private cardUniforms: Record<string, WebGLUniformLocation | null> = {};
  private postUniforms: Record<string, WebGLUniformLocation | null> = {};

  // Layout metrics (CSS pixels)
  private width = 1;
  private height = 1;
  private dpr = 1;
  private cardHeight = 320;
  private cardWidths: number[] = [];
  private baseCenters: number[] = [];
  private loopWidth = 1;
  private readonly gap = 18;
  private readonly cardHeightRatio = 0.55;

  // Physics & interaction state
  private pos = 0;
  private vel = 0;
  private targetPos = 0;
  private springK = 55;
  private activeIndex = 0;

  private isDragging = false;
  private dragStartX = 0;
  private dragLastX = 0;
  private dragTotalMove = 0;
  private dragSamples: Array<{ t: number; dx: number }> = [];
  private wheelSnapTimer: ReturnType<typeof setTimeout> | null = null;

  private zoomed = false;
  private zoomProgress = 0;
  private squeeze = 0;
  private introProgress = 0;
  private hasEnteredView = false;
  private isVisible = false;
  private isHovered = false;
  private isFocused = false;
  private isDark = false;

  private lastUserInteraction = 0;
  private lastAutoplayTick = 0;
  private lastLiftReported = 1;
  private lastCursor: "grab" | "grabbing" | "zoom-in" | "zoom-out" = "grab";

  private lastRenderCards: RenderCard[] = [];
  private rafId: number | null = null;
  private lastTime = 0;
  private destroyed = false;

  constructor(
    canvas: HTMLCanvasElement,
    items: LiquidCarouselItem[],
    callbacks: LiquidCarouselCallbacks,
    isDark: boolean
  ) {
    this.canvas = canvas;
    this.items = items;
    this.callbacks = callbacks;
    this.isDark = isDark;
    this.textures = items.map(() => ({
      texture: null,
      aspect: 1.414,
      placeholder: isDark ? [0.16, 0.17, 0.2] : [0.9, 0.91, 0.94],
      ready: 0,
      loadedAt: null,
    }));

    const supported = this.initGL();
    this.callbacks.onReadyChange?.(supported);

    if (supported) {
      this.resize();
      this.loadTextures();
      this.lastTime = performance.now();
      this.lastAutoplayTick = this.lastTime;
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

    this.cardProgram = createProgram(gl, CARD_VERTEX_SHADER, CARD_FRAGMENT_SHADER);
    this.postProgram = createProgram(gl, POST_VERTEX_SHADER, POST_FRAGMENT_SHADER);
    if (!this.cardProgram || !this.postProgram) return false;

    // Card unit quad [0..1]
    this.cardVao = gl.createVertexArray();
    gl.bindVertexArray(this.cardVao);
    this.cardBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cardBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]),
      gl.STATIC_DRAW
    );
    const cardPosLoc = gl.getAttribLocation(this.cardProgram, "aPos");
    gl.enableVertexAttribArray(cardPosLoc);
    gl.vertexAttribPointer(cardPosLoc, 2, gl.FLOAT, false, 0, 0);

    // Fullscreen triangle for post-process
    this.postVao = gl.createVertexArray();
    gl.bindVertexArray(this.postVao);
    this.postBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.postBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const postPosLoc = gl.getAttribLocation(this.postProgram, "aPos");
    gl.enableVertexAttribArray(postPosLoc);
    gl.vertexAttribPointer(postPosLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Uniform locations
    for (const name of [
      "uResolution",
      "uCenter",
      "uSize",
      "uTex",
      "uRadius",
      "uImgAspect",
      "uShift",
      "uReady",
      "uAlpha",
      "uZoomBlend",
      "uIsDark",
      "uPlaceholder",
    ]) {
      this.cardUniforms[name] = gl.getUniformLocation(this.cardProgram, name);
    }

    for (const name of ["uScene", "uResolution", "uStrength", "uDispersion"]) {
      this.postUniforms[name] = gl.getUniformLocation(this.postProgram, name);
    }

    // 1x1 fallback texture while images load
    this.fallbackTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fallbackTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([220, 224, 232, 255])
    );

    // Offscreen FBO
    this.fbo = gl.createFramebuffer();
    this.fboTex = gl.createTexture();

    return true;
  }

  private allocateFBO() {
    const gl = this.gl;
    if (!gl || !this.fbo || !this.fboTex) return;

    const w = Math.max(1, this.canvas.width);
    const h = Math.max(1, this.canvas.height);

    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      w,
      h,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.fboTex,
      0
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private loadTextures() {
    const gl = this.gl;
    if (!gl) return;

    this.items.forEach((item, i) => {
      const img = new window.Image();
      img.decoding = "async";
      img.onload = () => {
        if (this.destroyed || !this.gl) return;
        const aspect =
          img.naturalWidth && img.naturalHeight
            ? img.naturalWidth / img.naturalHeight
            : 1.414;

        const tex = this.gl.createTexture();
        if (!tex) return;

        this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
        this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, 0);
        this.gl.texImage2D(
          this.gl.TEXTURE_2D,
          0,
          this.gl.RGBA,
          this.gl.RGBA,
          this.gl.UNSIGNED_BYTE,
          img
        );
        this.gl.generateMipmap(this.gl.TEXTURE_2D);
        this.gl.texParameteri(
          this.gl.TEXTURE_2D,
          this.gl.TEXTURE_MIN_FILTER,
          this.gl.LINEAR_MIPMAP_LINEAR
        );
        this.gl.texParameteri(
          this.gl.TEXTURE_2D,
          this.gl.TEXTURE_MAG_FILTER,
          this.gl.LINEAR
        );
        this.gl.texParameteri(
          this.gl.TEXTURE_2D,
          this.gl.TEXTURE_WRAP_S,
          this.gl.CLAMP_TO_EDGE
        );
        this.gl.texParameteri(
          this.gl.TEXTURE_2D,
          this.gl.TEXTURE_WRAP_T,
          this.gl.CLAMP_TO_EDGE
        );

        const prevActive = this.activeIndex;
        this.textures[i] = {
          texture: tex,
          aspect,
          placeholder: sampleAverageColor(img),
          ready: 0,
          loadedAt: performance.now(),
        };

        this.computeLayout(prevActive);
      };
      img.src = item.image;
    });
  }

  private computeLayout(preserveIndex?: number) {
    this.cardHeight = this.height * this.cardHeightRatio;
    const maxCardW = Math.min(this.width * 0.84, this.cardHeight * 1.55);
    const minCardW = this.cardHeight * 0.68;

    this.cardWidths = this.textures.map((t) =>
      Math.max(minCardW, Math.min(maxCardW, this.cardHeight * t.aspect))
    );

    let cursor = 0;
    this.baseCenters = this.cardWidths.map((w) => {
      const center = cursor + w * 0.5;
      cursor += w + this.gap;
      return center;
    });

    this.loopWidth = Math.max(cursor, 1);

    if (preserveIndex !== undefined && this.baseCenters[preserveIndex] !== undefined) {
      const desired = this.baseCenters[preserveIndex];
      const delta = this.wrapDelta(desired - this.pos);
      if (!this.isDragging) {
        this.pos += delta;
        this.targetPos = this.pos;
      }
    }
  }

  private wrapDelta(d: number): number {
    const w = this.loopWidth;
    let r = ((d % w) + w) % w;
    if (r > w * 0.5) r -= w;
    return r;
  }

  public resize() {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    this.allocateFBO();
    this.computeLayout(this.activeIndex);
  }

  public setTheme(isDark: boolean) {
    this.isDark = isDark;
  }

  public setVisible(visible: boolean) {
    this.isVisible = visible;
    if (visible && !this.hasEnteredView) {
      this.hasEnteredView = true;
      this.lastAutoplayTick = performance.now();
    }
  }

  public setFocused(focused: boolean) {
    this.isFocused = focused;
  }

  public step(delta: number) {
    if (this.zoomed) {
      this.setZoom(false);
    }
    this.lastUserInteraction = performance.now();
    const nextIdx =
      (this.activeIndex + delta + this.items.length) % this.items.length;
    this.goToIndex(nextIdx, delta);
  }

  public goToIndex(index: number, directionHint = 0) {
    const targetBase = this.baseCenters[index];
    if (targetBase === undefined) return;

    let delta = this.wrapDelta(targetBase - this.pos);
    if (directionHint > 0 && delta < 0) delta += this.loopWidth;
    if (directionHint < 0 && delta > 0) delta -= this.loopWidth;

    this.springK = 55;
    this.targetPos = this.pos + delta;
  }

  public toggleZoom() {
    this.lastUserInteraction = performance.now();
    this.setZoom(!this.zoomed);
  }

  public exitZoom() {
    if (!this.zoomed) return;
    this.lastUserInteraction = performance.now();
    this.setZoom(false);
  }

  private setZoom(next: boolean) {
    if (this.zoomed === next) return;
    this.zoomed = next;
    this.callbacks.onZoomChange(next);
    if (next) {
      this.goToIndex(this.activeIndex);
    }
  }

  private snapToNearest(projectedPos: number) {
    let bestIdx = 0;
    let bestDelta = Infinity;
    for (let i = 0; i < this.baseCenters.length; i++) {
      const d = this.wrapDelta(this.baseCenters[i] - projectedPos);
      if (Math.abs(d) < Math.abs(bestDelta)) {
        bestDelta = d;
        bestIdx = i;
      }
    }
    const targetDelta = this.wrapDelta(this.baseCenters[bestIdx] - this.pos);
    this.springK = 55;
    this.targetPos = this.pos + targetDelta;
  }

  private hitTest(clientX: number, clientY: number): RenderCard | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // Check top-most rendered cards first
    for (let i = this.lastRenderCards.length - 1; i >= 0; i--) {
      const c = this.lastRenderCards[i];
      if (c.alpha < 0.25) continue;
      if (
        x >= c.cx - c.w * 0.5 &&
        x <= c.cx + c.w * 0.5 &&
        y >= c.cy - c.h * 0.5 &&
        y <= c.cy + c.h * 0.5
      ) {
        return c;
      }
    }
    return null;
  }

  private updateCursor(cursor: "grab" | "grabbing" | "zoom-in" | "zoom-out") {
    if (cursor !== this.lastCursor) {
      this.lastCursor = cursor;
      this.callbacks.onHoverCursorChange(cursor);
    }
  }

  public handlePointerDown(e: PointerEvent) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragLastX = e.clientX;
    this.dragTotalMove = 0;
    this.dragSamples = [];
    this.lastUserInteraction = performance.now();
    this.vel = 0;
    if (!this.zoomed) {
      this.updateCursor("grabbing");
    }
  }

  public handlePointerMove(e: PointerEvent) {
    this.isHovered = true;

    if (!this.isDragging) {
      const hit = this.hitTest(e.clientX, e.clientY);
      if (this.zoomed) {
        this.updateCursor("zoom-out");
      } else if (hit && hit.index === this.activeIndex && Math.abs(hit.rel) < 40) {
        this.updateCursor("zoom-in");
      } else {
        this.updateCursor("grab");
      }
      return;
    }

    const dx = e.clientX - this.dragLastX;
    this.dragLastX = e.clientX;
    this.dragTotalMove = Math.max(
      this.dragTotalMove,
      Math.abs(e.clientX - this.dragStartX)
    );

    if (this.zoomed) {
      if (this.dragTotalMove > 18) {
        this.setZoom(false);
      }
      return;
    }

    const now = performance.now();
    this.pos -= dx;
    this.targetPos = this.pos;
    this.dragSamples.push({ t: now, dx });

    const cutoff = now - 100;
    while (this.dragSamples.length > 0 && this.dragSamples[0].t < cutoff) {
      this.dragSamples.shift();
    }

    this.vel = -dx * 60;
    this.lastUserInteraction = now;
  }

  public handlePointerUp(e: PointerEvent) {
    if (!this.isDragging) return;
    this.isDragging = false;
    const now = performance.now();
    this.lastUserInteraction = now;

    // Click vs drag
    if (this.dragTotalMove < 6) {
      if (this.zoomed) {
        this.setZoom(false);
        this.updateCursor("grab");
        return;
      }

      const hit = this.hitTest(e.clientX, e.clientY);
      if (hit) {
        if (hit.index === this.activeIndex && Math.abs(hit.rel) < hit.w * 0.28) {
          this.setZoom(true);
          this.updateCursor("zoom-out");
        } else {
          this.goToIndex(hit.index);
          this.updateCursor("grab");
        }
      } else {
        this.updateCursor("grab");
      }
      return;
    }

    // Momentum release
    let sumDx = 0;
    for (const s of this.dragSamples) sumDx += s.dx;
    const span =
      this.dragSamples.length > 1
        ? Math.max(16, now - this.dragSamples[0].t)
        : 100;
    const avgVel = (-sumDx / span) * 1000;
    this.vel = avgVel;

    const projected = this.pos + avgVel * 0.26;
    this.snapToNearest(projected);
    this.updateCursor("grab");
  }

  public handlePointerLeave() {
    this.isHovered = false;
    if (this.isDragging) {
      this.isDragging = false;
      this.snapToNearest(this.pos + this.vel * 0.2);
    }
    this.updateCursor(this.zoomed ? "zoom-out" : "grab");
  }

  public handleWheel(e: WheelEvent) {
    const isHorizontal =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 1;
    const isShiftWheel = e.shiftKey && Math.abs(e.deltaY) > 1;

    if (!isHorizontal && !isShiftWheel) return;

    e.preventDefault();
    if (this.zoomed) this.setZoom(false);

    const delta = isHorizontal ? e.deltaX : e.deltaY;
    this.springK = 80;
    this.targetPos += delta * 1.15;
    this.lastUserInteraction = performance.now();

    if (this.wheelSnapTimer) clearTimeout(this.wheelSnapTimer);
    this.wheelSnapTimer = setTimeout(() => {
      this.snapToNearest(this.targetPos);
    }, 150);
  }

  private getZoomScale(cardIdx: number): number {
    const cw = this.cardWidths[cardIdx] || this.cardHeight * 1.4;
    const ch = this.cardHeight;
    return Math.min(1.3, (this.height * 0.84) / ch, (this.width * 0.9) / cw);
  }

  private loop = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    this.stepSimulation(now, dt);
    this.render(now);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private stepSimulation(now: number, dt: number) {
    // Intro rise once scrolled into view
    if (this.hasEnteredView && this.introProgress < 1) {
      this.introProgress = Math.min(1, this.introProgress + dt / 1.45);
    }

    // Autoplay (4s interval when idle)
    if (
      this.isVisible &&
      this.hasEnteredView &&
      !this.isDragging &&
      !this.isHovered &&
      !this.isFocused &&
      !this.zoomed &&
      now - this.lastUserInteraction > 3000 &&
      now - this.lastAutoplayTick > 4000
    ) {
      this.lastAutoplayTick = now;
      const nextIdx = (this.activeIndex + 1) % this.items.length;
      this.goToIndex(nextIdx, 1);
    }

    // Spring physics when not actively dragging
    if (!this.isDragging) {
      const disp = this.targetPos - this.pos;
      const damping = 2 * Math.sqrt(this.springK);
      const acc = this.springK * disp - damping * this.vel;
      this.vel += acc * dt;
      this.pos += this.vel * dt;

      if (Math.abs(disp) < 0.05 && Math.abs(this.vel) < 0.05) {
        this.pos = this.targetPos;
        this.vel = 0;
      }
    }

    // Smooth velocity squeeze
    const targetSqueeze = Math.min(Math.abs(this.vel) / 2600, 1) * 0.16;
    const sqEase = 1 - Math.exp(-dt * 12);
    this.squeeze += (targetSqueeze - this.squeeze) * sqEase;

    // Smooth zoom progress
    const targetZoom = this.zoomed ? 1 : 0;
    const zEase = 1 - Math.exp(-dt * 9.5);
    this.zoomProgress += (targetZoom - this.zoomProgress) * zEase;
    if (Math.abs(targetZoom - this.zoomProgress) < 0.001) {
      this.zoomProgress = targetZoom;
    }

    // Determine closest card to center
    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < this.baseCenters.length; i++) {
      const d = Math.abs(this.wrapDelta(this.baseCenters[i] - this.pos));
      if (d < closestDist) {
        closestDist = d;
        closestIdx = i;
      }
    }

    if (closestIdx !== this.activeIndex) {
      this.activeIndex = closestIdx;
      this.callbacks.onActiveChange(closestIdx);
    }

    // Sync CSS --gallery-lift for caption spacing under zoomed card
    const zoomScale = this.getZoomScale(this.activeIndex);
    const lift = 1 + (zoomScale - 1) * this.zoomProgress;
    if (Math.abs(lift - this.lastLiftReported) > 0.002) {
      this.lastLiftReported = lift;
      this.callbacks.onLiftChange(lift);
    }

    // Update texture fade-ins
    for (const tex of this.textures) {
      if (tex.loadedAt !== null && tex.ready < 1) {
        tex.ready = Math.min(1, (now - tex.loadedAt) / 450);
      }
    }
  }

  private render(now: number) {
    const gl = this.gl;
    if (!gl || !this.cardProgram || !this.postProgram || !this.fbo) return;
    void now;

    const wPx = this.canvas.width;
    const hPx = this.canvas.height;
    const stageCenterX = this.width * 0.5;
    const stageCenterY = this.height * 0.5;

    // Build visible card list
    const renderCards: RenderCard[] = [];
    const squeezeScale = 1 - this.squeeze * (1 - this.zoomProgress);
    const activeZoomScale = this.getZoomScale(this.activeIndex);

    for (let i = 0; i < this.items.length; i++) {
      const rel = this.wrapDelta(this.baseCenters[i] - this.pos);
      const baseW = this.cardWidths[i] || this.cardHeight * 1.4;
      const baseH = this.cardHeight;

      const isActive = i === this.activeIndex;
      const zp = this.zoomProgress;

      // Intro stagger based on distance from center
      const distNorm = Math.min(1, Math.abs(rel) / (this.width * 0.6));
      const localIntro = Math.max(
        0,
        Math.min(1, (this.introProgress - distNorm * 0.25) / 0.75)
      );
      const easedIntro = 1 - Math.pow(1 - localIntro, 3);
      const introYOffset = (1 - easedIntro) * this.height * 0.42;
      const introScale = 0.65 + 0.35 * easedIntro;

      let scale = squeezeScale * introScale;
      let cx = stageCenterX + rel * squeezeScale;
      let alpha = easedIntro;

      if (zp > 0.001) {
        if (isActive) {
          scale = (1 + (activeZoomScale - 1) * zp) * introScale;
          cx = stageCenterX + rel * (1 - zp);
        } else {
          const dir = rel >= 0 ? 1 : -1;
          cx += dir * this.width * 0.55 * zp;
          alpha *= Math.max(0, 1 - zp * 1.35);
        }
      }

      const w = baseW * scale;
      const h = baseH * scale;

      if (cx + w * 0.65 < -120 || cx - w * 0.65 > this.width + 120) continue;
      if (alpha <= 0.01) continue;

      const shift = Math.max(-1, Math.min(1, rel / (this.width * 0.75)));

      renderCards.push({
        index: i,
        rel,
        cx,
        cy: stageCenterY + introYOffset,
        w,
        h,
        shift,
        alpha,
        zoomBlend: isActive ? zp : 0,
      });
    }

    // Sort outside-in so center card always draws on top
    renderCards.sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel));
    this.lastRenderCards = renderCards;

    // === PASS 1: Draw all cards into offscreen FBO ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, wPx, hPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.cardProgram);
    gl.bindVertexArray(this.cardVao);
    gl.uniform2f(this.cardUniforms.uResolution, wPx, hPx);
    gl.uniform1f(this.cardUniforms.uRadius, 18 * this.dpr);
    gl.uniform1f(this.cardUniforms.uIsDark, this.isDark ? 1.0 : 0.0);
    gl.uniform1i(this.cardUniforms.uTex, 0);

    gl.activeTexture(gl.TEXTURE0);

    for (const card of renderCards) {
      const texInfo = this.textures[card.index];
      gl.bindTexture(gl.TEXTURE_2D, texInfo.texture || this.fallbackTex);
      gl.uniform2f(
        this.cardUniforms.uCenter,
        card.cx * this.dpr,
        card.cy * this.dpr
      );
      gl.uniform2f(
        this.cardUniforms.uSize,
        card.w * this.dpr,
        card.h * this.dpr
      );
      gl.uniform1f(this.cardUniforms.uImgAspect, texInfo.aspect);
      gl.uniform1f(this.cardUniforms.uShift, card.shift);
      gl.uniform1f(this.cardUniforms.uReady, texInfo.ready);
      gl.uniform1f(this.cardUniforms.uAlpha, card.alpha);
      gl.uniform1f(this.cardUniforms.uZoomBlend, card.zoomBlend);
      gl.uniform3fv(this.cardUniforms.uPlaceholder, texInfo.placeholder);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // === PASS 2: Post-process S-curve lens warp + RGB chromatic dispersion ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, wPx, hPx);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.postProgram);
    gl.bindVertexArray(this.postVao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.uniform1i(this.postUniforms.uScene, 0);
    gl.uniform2f(this.postUniforms.uResolution, wPx, hPx);

    // Fade lens warp & dispersion smoothly during intro and down to 0 when zoomed
    const warpStrength = this.introProgress * (1 - this.zoomProgress);
    gl.uniform1f(this.postUniforms.uStrength, warpStrength);
    gl.uniform1f(this.postUniforms.uDispersion, 0.48);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  public destroy() {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.wheelSnapTimer) clearTimeout(this.wheelSnapTimer);

    const gl = this.gl;
    if (!gl) return;

    for (const t of this.textures) {
      if (t.texture) gl.deleteTexture(t.texture);
    }
    if (this.fallbackTex) gl.deleteTexture(this.fallbackTex);
    if (this.fboTex) gl.deleteTexture(this.fboTex);
    if (this.fbo) gl.deleteFramebuffer(this.fbo);
    if (this.cardBuf) gl.deleteBuffer(this.cardBuf);
    if (this.postBuf) gl.deleteBuffer(this.postBuf);
    if (this.cardVao) gl.deleteVertexArray(this.cardVao);
    if (this.postVao) gl.deleteVertexArray(this.postVao);
    if (this.cardProgram) gl.deleteProgram(this.cardProgram);
    if (this.postProgram) gl.deleteProgram(this.postProgram);
  }
}
