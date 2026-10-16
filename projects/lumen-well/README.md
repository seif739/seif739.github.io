# Lumen Well

Lumen Well is a compact cinematic physics puzzle built for the web. Guide a luminous pearl through eleven open-edged chambers by tilting the board. Falling into the abyss—or touching an active light hazard—costs one of three lives shared by the entire run.

## Run locally

Serve the repository root so shared portfolio fonts and links resolve:

```bash
python -m http.server 8888
```

Open `http://localhost:8888/projects/lumen-well/`.

## Controls

- Hold and drag toward a direction to tilt.
- Arrow keys or WASD also tilt the chamber.
- `R` resets the current chamber.
- `Escape` pauses or skips the opening sequence.

## Chambers

The board has no perimeter rails. Internal puzzle barriers, bumpers, and moving obstacles remain:

- **Light gates** are solid while the pearl is fast and retract once it slows below the
  chamber's threshold. A gate only re-reads the pearl's speed while the pearl is clear of it,
  so it can never close around the pearl.
- **Prisms** are angled glass mirrors. The pearl reflects off the nearest point of the
  segment, so a straight roll can be carried sideways.

The eleven chambers form one continuous run. Rolling beyond any platform edge drops the pearl
into the abyss and removes a life. Nothing closes the bottom of the well: the camera pitches
down and the pearl keeps falling past lit depth rings, stretching into a comet and dissolving
into the dark instead of cutting away. If light remains it rebuilds itself at the start point
out of a shell of quantised cubes that fly in from the void and snap onto a grid before the
glass takes over; losing the third life restarts the full passage.

Later chambers add smooth raised slopes, directional light currents, weighted floor plates,
linked rotating prisms, lethal speed-reading gates, timed laser filaments, and true or false
wells. A closed slow-gate and an active laser disperse the pearl into quantised light instead
of making it fall through solid geometry.

## Opening sequence

The scene boots behind the title, then a five-shot camera move arrives in the sanctuary,
discovers the chamber, meets the pearl, follows its route to the well, and settles into the
playing view, where the start control appears. `Skip opening`, `Space`, `Enter`, or `Escape`
hands the camera straight to the playing view, and reduced motion skips the move entirely.

## Rendering

- Three.js with clearcoat, iridescence, restrained transmission, soft shadows, and generated environment lighting
- Eleven level-specific palettes carried by the platform, mechanics, distant lighting, and sky rather than decorative side architecture
- Custom GLSL marble motifs, animated recessed wells, atmospheric dust, a crisp vignette, and restrained film grain
- Mirror-like floor reflections of the pearl and wells, computed in the floor shader so they cost no extra render pass
- A sharp single-pass image throughout; depth comes from lighting, fog, scale, and the abyss rather than depth-of-field blur
- Moving spotlights, volumetric-looking light shafts, bloom post-processing, a shot-based camera director for the opening and each chamber entry, solve close-ups, and adaptive pixel ratio
- Deterministic fixed-step 2D sphere physics mapped into a 3D chamber
- Eleven data-driven levels with open edges, integrated terrain, dominant currents, collapsing plates, bumpers, moving barriers, lethal speed-gated light curtains, timed lasers, linked prisms, and ordered lumen seals
- Layered procedural Web Audio with rolling texture, material-specific impacts, chamber tuning, and supported mobile haptics
- High, balanced, and light render tiers with automatic mobile framing and performance fallback
- No downloaded or paid visual/audio assets

