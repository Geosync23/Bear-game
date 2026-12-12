# Bear

Art-style tech demo for a pixel-art open-world life sim about being a bear.

Six living forest scenes, all generated in code (no image assets):

1. **Golden Hour Grove** – warm sun shafts, rim-lit trunks (isometric-style 2D)
2. **Misty Hollow** – side-on parallax through teal fog
3. **Wildflower Pond** – saturated meadow and lily pond
4. **Olive Storybook** – limited palette, bold outlines
5. **Moonlit Emerald** – night forest, fireflies, glowing stream
6. **Diorama 3D** – real 3D (three.js) with a pixel-art outline + dither filter

Tap to walk, hold to keep walking (hold far away to run).

## Run

Static site, no build step. Serve the folder and open it:

    python3 -m http.server 8000

## Layout

- `js/styles.js` – palettes and settings for each look
- `js/sprites.js` – procedural trees, bushes, grass, flowers, rocks
- `js/creatures.js` – animals modelled as ellipsoids, ray-cast into sprites
- `js/world.js` – 2D scene runtime (ground bake, wind, particles, wildlife)
- `js/scene3d.js` – the 3D scene and its pixel-art post process
