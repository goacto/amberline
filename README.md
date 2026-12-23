# Amberline

GOACTO's tactile 3D hover-runner, and a live **BASIC vs AAA** rendering showcase.

Steer a magnetic orb down a tilted slate track. Thread amber boost gates, dodge obstacles, chain combos, and chase a high score. Flip the top-bar toggle mid-run to swap the entire Three.js pipeline with no reload.

## Play

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

- Desktop: `A` / `D` or arrow keys, or drag with the mouse
- Phone: swipe or drag
- Restart: on-screen button, `R`, `Space`, or tap after a crash
- Toggle: **BASIC** / **AAA** in the top bar

## Rendering modes

**BASIC** is the classic first-pass look: Lambert shading, one harsh directional light, no reflections, maps, shadows, fog, tone mapping, or bloom.

**AAA** is a full PBR pipeline: procedural PMREM HDRI lighting, canvas normal / roughness / metalness maps, soft and contact shadows, atmospheric fog, ACES filmic tone mapping, sRGB output, and selective bloom.

Add `?shot=1` to freeze a matching camera pose for side-by-side captures.
