import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { createTextureKit } from "./textures.js";
import { createAudio } from "./audio.js";

const TRACK_HALF = 3.35;
const PLAYER_RADIUS = 0.42;
const PLAYER_Y = 0.74;
const BEST_KEY = "amberline-best";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function isMobileView() {
  return window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820;
}

export function createGame(canvas, ui) {
  const params = new URLSearchParams(window.location.search);
  const shotMode = params.get("shot") === "1";
  const startMode = params.get("mode") === "basic" ? "basic" : "aaa";
  const mobile = isMobileView();
  const errors = [];

  window.addEventListener("error", (event) => {
    errors.push(String(event.message || event.error || "error"));
  });
  window.addEventListener("unhandledrejection", (event) => {
    errors.push(String(event.reason || "rejection"));
  });

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !mobile,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.set(0, 3.55, 7.6);

  const textures = createTextureKit(renderer.capabilities.getMaxAnisotropy());
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(textures.hdri);
  const fog = new THREE.FogExp2(0x101826, 0.0115);
  const basicBg = new THREE.Color("#243044");

  const audio = createAudio();
  const registry = [];

  function mats(basic, aaa) {
    return { basic, aaa };
  }

  function bind(mesh, pair, { cast = true, receive = true } = {}) {
    mesh.userData.pair = pair;
    mesh.userData.cast = cast;
    mesh.userData.receive = receive;
    mesh.material = pair.aaa;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    registry.push(mesh);
    return mesh;
  }

  const trackPair = mats(
    new THREE.MeshLambertMaterial({ color: 0x334155 }),
    new THREE.MeshStandardMaterial({
      color: 0x8aa0b8,
      map: textures.track.map,
      normalMap: textures.track.normalMap,
      roughnessMap: textures.track.roughnessMap,
      metalnessMap: textures.track.metalnessMap,
      metalness: 0.86,
      roughness: 0.38,
      envMapIntensity: 1.15,
    }),
  );

  const railPair = mats(
    new THREE.MeshLambertMaterial({ color: 0x2dd4bf }),
    new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      map: textures.rail.map,
      metalness: 0.7,
      roughness: 0.28,
      emissive: 0x0f766e,
      emissiveIntensity: 0.85,
    }),
  );

  const orbPair = mats(
    new THREE.MeshLambertMaterial({ color: 0xf59e0b }),
    new THREE.MeshStandardMaterial({
      color: 0xf6c453,
      map: textures.orb.map,
      normalMap: textures.orb.normalMap,
      roughnessMap: textures.orb.roughnessMap,
      metalnessMap: textures.orb.metalnessMap,
      metalness: 0.95,
      roughness: 0.22,
      envMapIntensity: 1.35,
    }),
  );

  const ringPair = mats(
    new THREE.MeshLambertMaterial({ color: 0x2dd4bf }),
    new THREE.MeshStandardMaterial({
      color: 0x99f6e4,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.7,
    }),
  );

  const rockPair = mats(
    new THREE.MeshLambertMaterial({ color: 0x64748b }),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: textures.rock.map,
      normalMap: textures.rock.normalMap,
      roughnessMap: textures.rock.roughnessMap,
      metalnessMap: textures.rock.metalnessMap,
      metalness: 0.42,
      roughness: 0.58,
      envMapIntensity: 0.9,
    }),
  );

  const gatePair = mats(
    new THREE.MeshLambertMaterial({ color: 0xf59e0b }),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.65,
      roughness: 0.22,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    }),
  );

  const pylonPair = mats(
    new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.55,
      roughness: 0.48,
    }),
  );

  const wallPair = mats(
    new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.28,
      roughness: 0.78,
      envMapIntensity: 0.7,
    }),
  );

  const world = new THREE.Group();
  world.rotation.z = shotMode ? 0.04 : 0.07;
  scene.add(world);

  const track = bind(new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.28, 120), trackPair), trackPair);
  track.position.set(0, -0.14, -40);
  world.add(track);

  const leftRail = bind(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 120), railPair), railPair, {
    cast: false,
  });
  leftRail.position.set(-3.52, 0.08, -40);
  world.add(leftRail);

  const rightRail = bind(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 120), railPair), railPair, {
    cast: false,
  });
  rightRail.position.set(3.52, 0.08, -40);
  world.add(rightRail);

  const ties = [];
  for (let i = 0; i < 28; i += 1) {
    const tie = bind(new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.05, 0.18), railPair), railPair, {
      cast: false,
    });
    tie.position.set(0, 0.02, -i * 4);
    world.add(tie);
    ties.push(tie);
  }

  const pylons = [];
  for (let i = 0; i < 18; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const pylon = bind(new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.4, 0.38), pylonPair), pylonPair, {
      cast: false,
    });
    pylon.position.set(side * 4.35, 1.1, -i * 6);
    world.add(pylon);
    pylons.push(pylon);
  }

  const walls = [];
  for (let i = 0; i < 10; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const wall = bind(new THREE.Mesh(new THREE.BoxGeometry(1.4, 6 + (i % 3), 8), wallPair), wallPair, {
      cast: false,
    });
    wall.position.set(side * 8.4, 2.2, -i * 10);
    world.add(wall);
    walls.push(wall);
  }

  const player = new THREE.Group();
  const orb = bind(new THREE.Mesh(new THREE.SphereGeometry(PLAYER_RADIUS, 32, 24), orbPair), orbPair);
  const ring = bind(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 10, 36), ringPair), ringPair, {
    cast: false,
  });
  ring.rotation.x = Math.PI / 2;
  player.add(orb, ring);
  player.position.set(0, PLAYER_Y, 0);
  world.add(player);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.03;
  world.add(contact);

  const trail = [];
  for (let i = 0; i < 7; i += 1) {
    const ghost = new THREE.Mesh(
      new THREE.SphereGeometry(PLAYER_RADIUS * (0.72 - i * 0.06), 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.18 - i * 0.02,
        depthWrite: false,
      }),
    );
    ghost.visible = false;
    world.add(ghost);
    trail.push(ghost);
  }

  const obstacles = [];
  for (let i = 0; i < 16; i += 1) {
    const group = new THREE.Group();
    const body = bind(new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.85, 0.72), rockPair), rockPair);
    body.position.y = 0.93;
    const stripe = bind(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.76), gatePair), gatePair, {
      cast: false,
    });
    stripe.position.y = 1.42;
    group.add(body, stripe);
    group.visible = false;
    group.userData = { active: false, halfX: 0.78, halfZ: 0.42, nearChecked: false };
    world.add(group);
    obstacles.push(group);
  }

  const gates = [];
  for (let i = 0; i < 8; i += 1) {
    const group = new THREE.Group();
    const torus = bind(new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.09, 12, 36), gatePair), gatePair, {
      cast: false,
    });
    const innerPair = mats(
      new THREE.MeshLambertMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        metalness: 0.2,
        roughness: 0.4,
      }),
    );
    const inner = bind(new THREE.Mesh(new THREE.CircleGeometry(0.96, 28), innerPair.aaa), innerPair, {
      cast: false,
      receive: false,
    });
    group.add(torus, inner);
    group.visible = false;
    group.userData = { active: false, radius: 1.02, passed: false };
    world.add(group);
    gates.push(group);
  }

  const particleCount = mobile ? 90 : 160;
  const particlePos = new Float32Array(particleCount * 3);
  const particleVel = new Float32Array(particleCount * 3);
  const particleLife = new Float32Array(particleCount);
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePos, 3));
  const particles = new THREE.Points(
    particleGeo,
    new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.12,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  world.add(particles);

  const basicSun = new THREE.DirectionalLight(0xffffff, 1.45);
  basicSun.position.set(3.5, 9, 5);
  scene.add(basicSun);

  const aaaSun = new THREE.DirectionalLight(0xffe1b0, 2.85);
  aaaSun.position.set(6.5, 11, 4.5);
  aaaSun.castShadow = true;
  aaaSun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  aaaSun.shadow.camera.near = 1;
  aaaSun.shadow.camera.far = 36;
  aaaSun.shadow.camera.left = -12;
  aaaSun.shadow.camera.right = 12;
  aaaSun.shadow.camera.top = 12;
  aaaSun.shadow.camera.bottom = -12;
  aaaSun.shadow.bias = -0.0007;
  aaaSun.shadow.normalBias = 0.03;
  aaaSun.shadow.radius = 3.2;
  scene.add(aaaSun);
  scene.add(aaaSun.target);

  const hemi = new THREE.HemisphereLight(0xb7efe8, 0x1a1208, 0.62);
  scene.add(hemi);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    mobile ? 0.32 : 0.42,
    0.48,
    0.78,
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let mode = startMode;
  let state = shotMode ? "shot" : "run";
  let score = 0;
  let combo = 1;
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let speed = 20;
  let spawnTimer = 0.15;
  let hintGone = false;
  let bannerTimer = 0;
  let crashLock = 0;
  let shake = 0;
  let fovPunch = 0;
  let fps = 60;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let last = performance.now();
  let targetX = 0;
  let playerVX = 0;
  let dragging = false;
  let dragOriginX = 0;
  let dragOriginTarget = 0;
  let lastLane = 1;
  let lastCombo = 1;
  let lastScoreFloor = 0;
  let steerLeftHeld = false;
  let steerRightHeld = false;
  const keys = new Set();
  const trailHistory = [];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function laneIndex(x) {
    if (x < -1.075) return 0;
    if (x > 1.075) return 2;
    return 1;
  }

  function bumpHud(el) {
    if (!el) return;
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
  }

  function syncMuteButton(muted) {
    if (!ui.muteBtn) return;
    ui.muteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
    ui.muteBtn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    ui.muteBtn.title = muted ? "Unmute" : "Mute";
  }

  function syncTouchUi() {
    document.body.classList.toggle("touch-ui", isMobileView());
  }

  function setSpeedlines(intensity) {
    if (!ui.speedlines) return;
    const amount = reduceMotion ? 0 : clamp(intensity, 0, 1);
    ui.speedlines.style.opacity = String(amount * (mode === "aaa" ? 1 : 0.5));
    ui.speedlines.classList.toggle("active", amount > 0.08);
  }

  function applyMode(next, announce = true) {
    mode = next;
    const aaa = mode === "aaa";
    renderer.toneMapping = aaa ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = aaa ? 1.22 : 1;
    renderer.outputColorSpace = aaa ? THREE.SRGBColorSpace : THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = aaa;
    scene.fog = aaa ? fog : null;
    scene.environment = aaa ? envRT.texture : null;
    scene.background = aaa ? textures.sky : basicBg;
    basicSun.visible = !aaa;
    aaaSun.visible = aaa;
    hemi.visible = aaa;
    contact.visible = aaa;
    particles.material.opacity = aaa ? 0.95 : 0.55;

    for (const mesh of registry) {
      const pair = mesh.userData.pair;
      if (!pair) continue;
      mesh.material = aaa ? pair.aaa : pair.basic;
      mesh.castShadow = aaa && mesh.userData.cast;
      mesh.receiveShadow = aaa && mesh.userData.receive;
      mesh.material.needsUpdate = true;
    }

    ui.basicBtn.setAttribute("aria-selected", aaa ? "false" : "true");
    ui.aaaBtn.setAttribute("aria-selected", aaa ? "true" : "false");

    if (announce) {
      ui.shock.classList.remove("fire");
      void ui.shock.offsetWidth;
      ui.shock.classList.add("fire");
      audio.ui();
    }
  }

  function updateHud() {
    const floored = Math.floor(score);
    ui.score.textContent = String(floored);
    ui.combo.textContent = `x${combo}`;
    ui.best.textContent = `Best ${Math.floor(best)}`;
    ui.combo.classList.toggle("hot", combo >= 3);
    if (combo !== lastCombo) {
      bumpHud(ui.combo);
      lastCombo = combo;
    }
    if (floored !== lastScoreFloor) {
      if (Math.floor(floored / 100) !== Math.floor(lastScoreFloor / 100)) bumpHud(ui.score);
      lastScoreFloor = floored;
    }
  }

  function showBanner(text) {
    ui.banner.textContent = text;
    ui.banner.classList.remove("hidden");
    ui.banner.classList.add("show");
    bannerTimer = 0.7;
  }

  function hideHint() {
    if (hintGone) return;
    hintGone = true;
    ui.hint.classList.add("gone");
  }

  function burst(x, y, z, count, color) {
    particles.material.color.set(color);
    let spawned = 0;
    for (let i = 0; i < particleCount && spawned < count; i += 1) {
      if (particleLife[i] > 0) continue;
      particleLife[i] = 0.45 + Math.random() * 0.35;
      particlePos[i * 3] = x;
      particlePos[i * 3 + 1] = y;
      particlePos[i * 3 + 2] = z;
      particleVel[i * 3] = (Math.random() - 0.5) * 6;
      particleVel[i * 3 + 1] = Math.random() * 4;
      particleVel[i * 3 + 2] = (Math.random() - 0.5) * 6;
      spawned += 1;
    }
    particleGeo.attributes.position.needsUpdate = true;
  }

  function recycleDecor(list, span, dt) {
    for (const item of list) {
      item.position.z += speed * dt;
      if (item.position.z > 10) item.position.z -= span;
    }
  }

  function spawnObstacle(x, z) {
    const slot = obstacles.find((item) => !item.userData.active);
    if (!slot) return;
    slot.visible = true;
    slot.userData.active = true;
    slot.userData.nearChecked = false;
    slot.position.set(x, 0, z);
  }

  function spawnGate(x, z) {
    const slot = gates.find((item) => !item.userData.active);
    if (!slot) return;
    slot.visible = true;
    slot.userData.active = true;
    slot.userData.passed = false;
    slot.position.set(x, 1.15, z);
  }

  function spawnWave() {
    const lanes = [-2.15, 0, 2.15];
    const roll = Math.random();
    const z = -54;
    if (roll < 0.34) {
      spawnGate(lanes[(Math.random() * 3) | 0], z);
    } else if (roll < 0.68) {
      spawnObstacle(lanes[(Math.random() * 3) | 0], z);
    } else if (roll < 0.86) {
      const gateLane = (Math.random() * 3) | 0;
      let obsLane = (Math.random() * 3) | 0;
      if (obsLane === gateLane) obsLane = (obsLane + 1) % 3;
      spawnGate(lanes[gateLane], z);
      spawnObstacle(lanes[obsLane], z - 7);
    } else {
      const gap = (Math.random() * 3) | 0;
      for (let i = 0; i < 3; i += 1) {
        if (i !== gap) spawnObstacle(lanes[i], z);
      }
    }
  }

  function resetRun() {
    score = 0;
    combo = 1;
    speed = 20;
    spawnTimer = 0.35;
    targetX = 0;
    playerVX = 0;
    player.position.set(0, PLAYER_Y, 0);
    player.rotation.set(0, 0, 0);
    crashLock = 0;
    shake = 0;
    lastLane = 1;
    lastCombo = 1;
    steerLeftHeld = false;
    steerRightHeld = false;
    ui.steerLeft?.classList.remove("held");
    ui.steerRight?.classList.remove("held");
    setSpeedlines(0);
    state = shotMode ? "shot" : "run";
    ui.crash.classList.add("hidden");
    for (const item of obstacles) {
      item.visible = false;
      item.userData.active = false;
    }
    for (const item of gates) {
      item.visible = false;
      item.userData.active = false;
    }
    if (shotMode) buildShot();
    updateHud();
    audio.restart();
  }

  function buildShot() {
    spawnGate(0, -8.5);
    spawnObstacle(-2.15, -13.5);
    spawnObstacle(2.15, -18.5);
    spawnGate(2.15, -25);
    spawnObstacle(0, -31);
    player.position.x = 0.15;
  }

  function crash() {
    if (state !== "run") return;
    state = "dead";
    crashLock = 0.18;
    shake = 0.45;
    combo = 1;
    if (score > best) {
      best = score;
      localStorage.setItem(BEST_KEY, String(Math.floor(best)));
    }
    ui.crashScore.textContent = String(Math.floor(score));
    ui.crash.classList.remove("hidden");
    ui.hint.classList.add("gone");
    burst(player.position.x, player.position.y, player.position.z, 28, 0xf97316);
    audio.crash();
    setSpeedlines(0);
    if (navigator.vibrate) navigator.vibrate(28);
    updateHud();
  }

  function collectGate(gate) {
    combo += 1;
    score += 250 * combo;
    speed = Math.min(42, speed + 1.15);
    fovPunch = 1;
    shake = reduceMotion ? 0 : 0.16;
    burst(gate.position.x, gate.position.y, gate.position.z, 18, 0xfbbf24);
    showBanner(`GATE  x${combo}`);
    audio.gate(combo);
    if (navigator.vibrate) navigator.vibrate(12);
    updateHud();
  }

  function missGate() {
    combo = 1;
    updateHud();
  }

  function nearMiss() {
    score += 40 * combo;
    shake = reduceMotion ? shake : Math.max(shake, 0.22);
    fovPunch = Math.max(fovPunch, 0.42);
    showBanner("NEAR");
    audio.near();
    updateHud();
  }

  function setTargetFromClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    targetX = clamp(nx * (TRACK_HALF - 0.45), -TRACK_HALF + 0.5, TRACK_HALF - 0.5);
  }

  function onPointerDown(event) {
    audio.unlock();
    if (event.target.closest("button, a")) return;
    if (state === "dead" && crashLock <= 0) {
      resetRun();
      return;
    }
    dragging = true;
    dragOriginX = event.clientX;
    dragOriginTarget = targetX;
    canvas.setPointerCapture?.(event.pointerId);
    hideHint();
  }

  function onPointerMove(event) {
    if (!dragging || state !== "run") return;
    const rect = canvas.getBoundingClientRect();
    const dx = (event.clientX - dragOriginX) / rect.width;
    targetX = clamp(dragOriginTarget + dx * 8.4, -TRACK_HALF + 0.5, TRACK_HALF - 0.5);
  }

  function onPointerUp() {
    dragging = false;
  }

  function onKeyDown(event) {
    audio.unlock();
    if (event.code === "KeyM") {
      event.preventDefault();
      audio.toggleMute();
      return;
    }
    if (event.code === "Space" || event.code === "KeyR") {
      event.preventDefault();
      resetRun();
      return;
    }
    if (
      (event.code === "ArrowLeft" || event.code === "KeyA" || event.code === "ArrowRight" || event.code === "KeyD") &&
      !keys.has(event.code)
    ) {
      audio.lane();
    }
    keys.add(event.code);
    hideHint();
  }

  function bindSteer(button, side) {
    if (!button) return;
    const setHeld = (held) => {
      if (side < 0) steerLeftHeld = held;
      else steerRightHeld = held;
      button.classList.toggle("held", held);
    };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      audio.unlock();
      if (state === "dead" && crashLock <= 0) {
        resetRun();
        return;
      }
      setHeld(true);
      audio.lane();
      hideHint();
      button.setPointerCapture?.(event.pointerId);
    });
    button.addEventListener("pointerup", () => setHeld(false));
    button.addEventListener("pointercancel", () => setHeld(false));
    button.addEventListener("lostpointercapture", () => setHeld(false));
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const portrait = height > width;
    camera.aspect = width / height;
    camera.fov = portrait ? 70 : 58;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileView() ? 1.5 : 2));
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.setSize(width, height);
    syncTouchUi();
  }

  function update(dt) {
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) ui.banner.classList.remove("show");
    }
    if (crashLock > 0) crashLock -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (fovPunch > 0) fovPunch = Math.max(0, fovPunch - dt * 2.4);

    if (state === "shot") {
      camera.position.set(0.2, 3.4, 7.2);
      camera.lookAt(0, 0.7, -10);
      for (const gate of gates) {
        if (gate.userData.active) gate.rotation.z += dt * 0.6;
      }
      audio.hum(false);
      setSpeedlines(0);
      return;
    }

    if (state === "run") {
      if (keys.has("ArrowLeft") || keys.has("KeyA") || steerLeftHeld) targetX -= 7.4 * dt;
      if (keys.has("ArrowRight") || keys.has("KeyD") || steerRightHeld) targetX += 7.4 * dt;
      targetX = clamp(targetX, -TRACK_HALF + 0.5, TRACK_HALF - 0.5);

      const accel = (targetX - player.position.x) * 26 - playerVX * 9.5;
      playerVX += accel * dt;
      player.position.x = clamp(player.position.x + playerVX * dt, -TRACK_HALF + 0.48, TRACK_HALF - 0.48);
      player.position.y = PLAYER_Y + Math.sin(performance.now() * 0.008) * 0.04;
      player.rotation.z = -playerVX * 0.08;
      ring.rotation.z += dt * 2.4;
      orb.rotation.y += dt * 1.6;

      const lane = laneIndex(player.position.x);
      if (lane !== lastLane) {
        lastLane = lane;
        audio.lane();
      }
      audio.hum(true, speed, playerVX);
      setSpeedlines(0.22 + (speed - 20) / 28 + (combo - 1) * 0.08);

      speed = Math.min(42, speed + dt * 0.55);
      score += speed * dt * 14 * (1 + combo * 0.22);
      if (score > best) best = score;

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnWave();
        spawnTimer = Math.max(0.4, 0.92 - speed * 0.01);
      }

      recycleDecor(ties, 112, dt);
      recycleDecor(pylons, 108, dt);
      recycleDecor(walls, 100, dt);
      textures.track.map.offset.y -= speed * dt * 0.045;
      textures.track.normalMap.offset.y = textures.track.map.offset.y;
      textures.track.roughnessMap.offset.y = textures.track.map.offset.y;
      textures.track.metalnessMap.offset.y = textures.track.map.offset.y;

      for (const obstacle of obstacles) {
        if (!obstacle.userData.active) continue;
        obstacle.position.z += speed * dt;
        obstacle.rotation.y += dt * 0.4;
        const dz = Math.abs(obstacle.position.z - player.position.z);
        const dx = Math.abs(obstacle.position.x - player.position.x);
        if (dz < obstacle.userData.halfZ + PLAYER_RADIUS && dx < obstacle.userData.halfX + PLAYER_RADIUS) {
          crash();
        } else if (!obstacle.userData.nearChecked && obstacle.position.z > 0.35) {
          obstacle.userData.nearChecked = true;
          if (dx < obstacle.userData.halfX + PLAYER_RADIUS + 0.5) nearMiss();
        }
        if (obstacle.position.z > 10) {
          obstacle.visible = false;
          obstacle.userData.active = false;
        }
      }

      for (const gate of gates) {
        if (!gate.userData.active) continue;
        gate.position.z += speed * dt;
        gate.rotation.z += dt * 0.8;
        if (!gate.userData.passed && gate.position.z >= player.position.z) {
          gate.userData.passed = true;
          if (Math.abs(gate.position.x - player.position.x) < gate.userData.radius) collectGate(gate);
          else missGate();
        }
        if (gate.position.z > 10) {
          gate.visible = false;
          gate.userData.active = false;
        }
      }

      updateHud();
    } else {
      audio.hum(false);
      setSpeedlines(0);
    }

    contact.position.x = player.position.x;
    contact.position.z = player.position.z;
    aaaSun.position.set(player.position.x + 6.5, 11, 4.5);
    aaaSun.target.position.set(player.position.x, 0, -4);
    aaaSun.target.updateMatrixWorld();

    trailHistory.unshift(player.position.clone());
    if (trailHistory.length > 18) trailHistory.pop();
    trail.forEach((ghost, index) => {
      const sample = trailHistory[(index + 1) * 2];
      if (!sample || state === "dead") {
        ghost.visible = false;
        return;
      }
      ghost.visible = mode === "aaa";
      ghost.position.copy(sample);
    });

    for (let i = 0; i < particleCount; i += 1) {
      if (particleLife[i] <= 0) {
        particlePos[i * 3 + 1] = -20;
        continue;
      }
      particleLife[i] -= dt;
      particleVel[i * 3 + 1] -= 6 * dt;
      particlePos[i * 3] += particleVel[i * 3] * dt;
      particlePos[i * 3 + 1] += particleVel[i * 3 + 1] * dt;
      particlePos[i * 3 + 2] += particleVel[i * 3 + 2] * dt;
    }
    particleGeo.attributes.position.needsUpdate = true;

    const portrait = window.innerHeight > window.innerWidth;
    const baseFov = portrait ? 70 : 58;
    camera.fov = baseFov + fovPunch * 6;
    camera.updateProjectionMatrix();
    const followX = player.position.x * 0.35;
    const shakeAmp = reduceMotion ? 0 : shake;
    const shakeX = shakeAmp ? (Math.random() - 0.5) * shakeAmp * 0.35 : 0;
    const shakeY = shakeAmp ? (Math.random() - 0.5) * shakeAmp * 0.25 : 0;
    camera.position.x += (followX + shakeX - camera.position.x) * 0.12;
    camera.position.y = (portrait ? 4.15 : 3.55) + shakeY;
    camera.position.z = portrait ? 8.3 : 7.6;
    camera.lookAt(player.position.x * 0.2, 0.7, -9);
    camera.rotateZ(-playerVX * 0.025 + world.rotation.z * 0.15);
  }

  function render() {
    if (mode === "aaa") composer.render();
    else renderer.render(scene, camera);
  }

  function frame(now) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    fpsAccum += dt;
    fpsFrames += 1;
    if (fpsAccum >= 0.4) {
      fps = fpsFrames / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
    }
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  ui.basicBtn.addEventListener("click", () => {
    audio.unlock();
    applyMode("basic");
  });
  ui.aaaBtn.addEventListener("click", () => {
    audio.unlock();
    applyMode("aaa");
  });
  ui.restart.addEventListener("click", () => {
    audio.unlock();
    audio.ui();
    resetRun();
  });
  ui.crashRestart.addEventListener("click", (event) => {
    event.stopPropagation();
    audio.unlock();
    audio.ui();
    resetRun();
  });
  ui.muteBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    audio.toggleMute();
  });
  bindSteer(ui.steerLeft, -1);
  bindSteer(ui.steerRight, 1);
  audio.onMuteChange(syncMuteButton);

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", resize);
  window.addEventListener("pointerdown", () => audio.unlock(), { passive: true });

  applyMode(startMode, false);
  syncTouchUi();
  updateHud();
  if (shotMode) {
    ui.hint.classList.add("gone");
    buildShot();
  }
  resize();
  requestAnimationFrame(frame);

  return {
    setMode: (next) => applyMode(next === "basic" ? "basic" : "aaa"),
    getMode: () => mode,
    restart: resetRun,
    toggleMute: () => audio.toggleMute(),
    isMuted: () => audio.isMuted(),
    getState: () => ({
      mode,
      state,
      score: Math.floor(score),
      combo,
      best: Math.floor(best),
      speed,
      fps,
      playerX: player.position.x,
      muted: audio.isMuted(),
      audioUnlocked: audio.isUnlocked(),
    }),
    getFps: () => fps,
    getErrors: () => errors.slice(),
  };
}
