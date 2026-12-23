import * as THREE from "three";

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function toTexture(canvas, { repeat = [1, 1], srgb = false, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = anisotropy;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i += 1) {
    value += noise(x * freq, y * freq) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value;
}

function heightToNormal(heightCanvas, strength = 2.4) {
  const { width, height } = heightCanvas;
  const src = heightCanvas.getContext("2d").getImageData(0, 0, width, height).data;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(width, height);
  const data = image.data;

  const sample = (x, y) => {
    const sx = (x + width) % width;
    const sy = (y + height) % height;
    return src[(sy * width + sx) * 4] / 255;
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (y * width + x) * 4;
      data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  return canvas;
}

function fillNoise(ctx, width, height, painter) {
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = painter(x, y, width, height);
      const i = (y * width + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function createTextureKit(anisotropy = 8) {
  const trackAlbedo = makeCanvas(512, 512);
  const trackHeight = makeCanvas(512, 512);
  const trackRough = makeCanvas(512, 512);
  const trackMetal = makeCanvas(512, 512);
  const trackAlbedoCtx = trackAlbedo.getContext("2d");
  const trackHeightCtx = trackHeight.getContext("2d");
  const trackRoughCtx = trackRough.getContext("2d");
  const trackMetalCtx = trackMetal.getContext("2d");

  fillNoise(trackAlbedoCtx, 512, 512, (x, y) => {
    const panel = (Math.floor(x / 64) + Math.floor(y / 64)) % 2;
    const seam = x % 64 < 2 || y % 64 < 2 ? 0.55 : 1;
    const n = fbm(x / 48, y / 48);
    const base = panel ? 28 : 22;
    const v = (base + n * 18) * seam;
    return [v, v + 6, v + 14];
  });

  fillNoise(trackHeightCtx, 512, 512, (x, y) => {
    const seam = x % 64 < 3 || y % 64 < 3 ? 40 : 170;
    const groove = Math.abs((x % 64) - 32) < 2 ? 90 : 0;
    const n = fbm(x / 22, y / 22) * 40;
    const v = Math.max(0, Math.min(255, seam - groove + n));
    return [v, v, v];
  });

  fillNoise(trackRoughCtx, 512, 512, (x, y) => {
    const seam = x % 64 < 3 || y % 64 < 3 ? 210 : 92;
    const n = fbm(x / 30, y / 18) * 50;
    const v = Math.max(40, Math.min(230, seam + n - 20));
    return [v, v, v];
  });

  fillNoise(trackMetalCtx, 512, 512, (x, y) => {
    const seam = x % 64 < 3 || y % 64 < 3 ? 80 : 220;
    return [seam, seam, seam];
  });

  const orbAlbedo = makeCanvas(512, 512);
  const orbHeight = makeCanvas(512, 512);
  const orbRough = makeCanvas(512, 512);
  const orbMetal = makeCanvas(512, 512);
  const orbAlbedoCtx = orbAlbedo.getContext("2d");
  const orbHeightCtx = orbHeight.getContext("2d");
  const orbRoughCtx = orbRough.getContext("2d");
  const orbMetalCtx = orbMetal.getContext("2d");

  fillNoise(orbAlbedoCtx, 512, 512, (x, y) => {
    const brush = Math.sin(y * 0.35 + fbm(x / 40, y / 80) * 4) * 10;
    const n = fbm(x / 36, y / 36);
    return [210 + brush + n * 20, 128 + n * 18, 28 + n * 10];
  });

  fillNoise(orbHeightCtx, 512, 512, (x, y) => {
    const brush = 128 + Math.sin(y * 0.55) * 28 + fbm(x / 18, y / 40) * 36;
    return [brush, brush, brush];
  });

  fillNoise(orbRoughCtx, 512, 512, (x, y) => {
    const v = 48 + fbm(x / 24, y / 24) * 40;
    return [v, v, v];
  });

  fillNoise(orbMetalCtx, 512, 512, () => [235, 235, 235]);

  const rockAlbedo = makeCanvas(512, 512);
  const rockHeight = makeCanvas(512, 512);
  const rockRough = makeCanvas(512, 512);
  const rockMetal = makeCanvas(512, 512);
  const rockAlbedoCtx = rockAlbedo.getContext("2d");
  const rockHeightCtx = rockHeight.getContext("2d");
  const rockRoughCtx = rockRough.getContext("2d");
  const rockMetalCtx = rockMetal.getContext("2d");

  fillNoise(rockAlbedoCtx, 512, 512, (x, y) => {
    const n = fbm(x / 28, y / 28);
    const stripe = y > 210 && y < 250 ? 1 : 0;
    if (stripe) return [196, 122, 18];
    return [26 + n * 22, 32 + n * 24, 42 + n * 28];
  });

  fillNoise(rockHeightCtx, 512, 512, (x, y) => {
    const v = 90 + fbm(x / 16, y / 16) * 120;
    return [v, v, v];
  });

  fillNoise(rockRoughCtx, 512, 512, (x, y) => {
    const v = 140 + fbm(x / 20, y / 20) * 70;
    return [v, v, v];
  });

  fillNoise(rockMetalCtx, 512, 512, (x, y) => {
    const v = 40 + fbm(x / 26, y / 26) * 50;
    return [v, v, v];
  });

  const railAlbedo = makeCanvas(256, 256);
  const railCtx = railAlbedo.getContext("2d");
  fillNoise(railCtx, 256, 256, (x, y) => {
    const n = fbm(x / 18, y / 18);
    return [18 + n * 10, 92 + n * 30, 88 + n * 24];
  });

  const shadow = makeCanvas(128, 128);
  const shadowCtx = shadow.getContext("2d");
  const gradient = shadowCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  gradient.addColorStop(0, "rgba(0,0,0,0.72)");
  gradient.addColorStop(0.45, "rgba(0,0,0,0.28)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  shadowCtx.fillStyle = gradient;
  shadowCtx.fillRect(0, 0, 128, 128);

  const hdri = makeCanvas(1024, 512);
  const hdriCtx = hdri.getContext("2d");
  const sky = hdriCtx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#04060b");
  sky.addColorStop(0.4, "#0c1422");
  sky.addColorStop(0.5, "#123038");
  sky.addColorStop(0.545, "#8a5a16");
  sky.addColorStop(0.62, "#101826");
  sky.addColorStop(1, "#070b12");
  hdriCtx.fillStyle = sky;
  hdriCtx.fillRect(0, 0, 1024, 512);

  const sun = hdriCtx.createRadialGradient(740, 188, 6, 740, 188, 120);
  sun.addColorStop(0, "#fff6d8");
  sun.addColorStop(0.18, "#fbbf24");
  sun.addColorStop(0.45, "rgba(245,158,11,0.35)");
  sun.addColorStop(1, "rgba(245,158,11,0)");
  hdriCtx.fillStyle = sun;
  hdriCtx.fillRect(0, 0, 1024, 512);

  const tealGlow = hdriCtx.createRadialGradient(280, 268, 10, 280, 268, 180);
  tealGlow.addColorStop(0, "rgba(45,212,191,0.55)");
  tealGlow.addColorStop(1, "rgba(45,212,191,0)");
  hdriCtx.fillStyle = tealGlow;
  hdriCtx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 40; i += 1) {
    const x = hash(i, 3) * 1024;
    const y = 40 + hash(i, 9) * 160;
    hdriCtx.fillStyle = `rgba(226,232,240,${0.15 + hash(i, 4) * 0.35})`;
    hdriCtx.fillRect(x, y, 1.4, 1.4);
  }

  const hdriTexture = new THREE.CanvasTexture(hdri);
  hdriTexture.mapping = THREE.EquirectangularReflectionMapping;
  hdriTexture.colorSpace = THREE.SRGBColorSpace;
  hdriTexture.needsUpdate = true;

  const skyCanvas = makeCanvas(16, 512);
  const skyCtx = skyCanvas.getContext("2d");
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, "#070b14");
  skyGrad.addColorStop(0.38, "#10192b");
  skyGrad.addColorStop(0.56, "#16343c");
  skyGrad.addColorStop(0.68, "#2a2114");
  skyGrad.addColorStop(1, "#0b1220");
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 16, 512);
  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  skyTexture.needsUpdate = true;

  const trackNormal = heightToNormal(trackHeight, 3.1);
  const orbNormal = heightToNormal(orbHeight, 1.8);
  const rockNormal = heightToNormal(rockHeight, 2.6);

  return {
    hdri: hdriTexture,
    sky: skyTexture,
    contactShadow: toTexture(shadow, { anisotropy }),
    track: {
      map: toTexture(trackAlbedo, { repeat: [2, 8], srgb: true, anisotropy }),
      normalMap: toTexture(trackNormal, { repeat: [2, 8], anisotropy }),
      roughnessMap: toTexture(trackRough, { repeat: [2, 8], anisotropy }),
      metalnessMap: toTexture(trackMetal, { repeat: [2, 8], anisotropy }),
    },
    orb: {
      map: toTexture(orbAlbedo, { srgb: true, anisotropy }),
      normalMap: toTexture(orbNormal, { anisotropy }),
      roughnessMap: toTexture(orbRough, { anisotropy }),
      metalnessMap: toTexture(orbMetal, { anisotropy }),
    },
    rock: {
      map: toTexture(rockAlbedo, { srgb: true, anisotropy }),
      normalMap: toTexture(rockNormal, { anisotropy }),
      roughnessMap: toTexture(rockRough, { anisotropy }),
      metalnessMap: toTexture(rockMetal, { anisotropy }),
    },
    rail: {
      map: toTexture(railAlbedo, { repeat: [1, 10], srgb: true, anisotropy }),
    },
  };
}
