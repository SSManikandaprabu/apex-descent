# Apex Descent

A stylized golden-hour 3D downhill longboard racing game built with **Three.js** and **Vite**. Carve winding mountain switchbacks, draft past your rival **Kai**, chain powerslides and jumps through drifting blossom petals, and cross the lantern-lit Torii finish gate.

![Three.js](https://img.shields.io/badge/Three.js-0.172-black?logo=three.js)
![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?logo=vite&logoColor=white)
![Web%20Audio](https://img.shields.io/badge/Audio-Web%20Audio%20API-ff6b2b)
![Zero%20External%20Assets](https://img.shields.io/badge/Assets-100%25%20Procedural-34d399)

---

## Features

- **Stylized Golden-Hour World:** Custom atmospheric sky dome shader with drifting luminous clouds, three layered dusty blue-lavender mountain ridges, peach valley haze, sunlit teal lake, and drifting cherry blossom petals.
- **Instanced Foliage & Road Craft:** GPU wind-swaying alpha-cutout pine and broadleaf trees, crossed roadside grass tufts, cracked matte asphalt with normal maps, double yellow center & white edge lines, localized reflective wet puddles, metal W-beam guardrails, leaning wooden utility poles with sagging wires, and a glowing lantern-lit red Torii gate at the finish.
- **Expressive Skater & Rival "Kai":** Stylized rider in a navy hoodie with marigold stripe and fluttering orange scarf (crimson/cream/cyan colorway for Kai) on a wood-grain longboard with spinning urethane wheels and smooth pose blending (`tuck`, `carve`, `slide`, `jump`, `fall`, `victory`).
- **Arcade Momentum Physics & Scoring:** Downhill gravity, aero tuck boost, corner drift vs. grip (50–102 km/h), powerslides, jumps, traffic cars (retro two-tone compact coupes), near-miss detection, live gap to Kai in metres, and combo multipliers.
- **Procedural Web Audio Engine:** Speed-linked wind rush, urethane wheel rumble, powerslide screech, water splash hiss, jump/land/overtake/crash cues, and a soft ambient chord loop — zero external audio files.
- **Responsive HUD & Graphics Presets:** Timer, rival gap, speedometer, score & multiplier, pop-up trick alerts, pause/mute controls, live 2D mini track map, mobile touch buttons, result screen, and **Low / Medium / High** quality settings.

---

## Tracks

| Track | Character | Length | Target Time |
| --- | --- | --- | --- |
| **Hakone Pass** | Balanced sweeping switchbacks | 1,650 m | ~80 s |
| **Mist Ridge** | Longer wet curves & golden-hour haze | 1,700 m | ~82 s |
| **Cedar Gorge** | Tight technical hairpins & more traffic | 1,620 m | ~78 s |

---

## Controls

| Action | Keyboard | Mobile |
| --- | --- | --- |
| Steer / Carve | `A` / `D` or `←` / `→` | On-screen `◀` / `▶` |
| Tuck (Speed Up) | `W` / `↑` | On-screen `▲` |
| Powerslide | `Space` | On-screen `SLIDE` |
| Jump | `J` | On-screen `JUMP` |
| Pause / Resume | `P` / `Esc` | Pause button |
| Quick Restart | `R` | Pause / Result screen |

---

## Graphics Presets

| Preset | Shadows | Post-Processing | Foliage & Petals |
| --- | --- | --- | --- |
| **Low** | Off | Disabled | Reduced density |
| **Medium** | 1024×1024 PCF soft shadows | Bloom + color grade + speed blur | Balanced density |
| **High** | 2048×2048 PCF soft shadows | Bloom + color grade + speed blur | Full density |

---

## Getting Started

```bash
git clone https://github.com/SSManikandaprabu/apex-descent.git
cd apex-descent
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173/`).

### Production Build

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
apex-descent/
├── index.html          # App shell, HUD overlays, menus, and touch controls
├── vite.config.js      # Vite configuration
├── package.json        # Dependencies and scripts
└── src/
    ├── main.js         # UI wiring, input bindings, minimap rendering
    ├── game.js         # Core loop, physics, rival AI, camera, post-processing
    ├── tracks.js       # Parametric downhill track definitions & puddle queries
    ├── world.js        # Sky dome, mountains, road, puddles, trees, poles, Torii, cars
    ├── skater.js       # Stylized rider, scarf physics, longboard & pose blending
    ├── textures.js     # Procedural CanvasTexture PBR & alpha-cutout generators
    ├── audio.js        # Web Audio API sound & ambient music synthesizer
    └── style.css       # Glass-morphism HUD & responsive mobile layout
```
