# Last Watch · Survival Game

Last Watch (Son Nöbet) is a third-person zombie survival game set in a rural village with scattered houses and woodland. The browser prototype uses Three.js and Vite. You can choose English or Turkish on the title screen.

## Run locally

```bash
npm ci
npm run dev
```

Open [localhost:5173](http://127.0.0.1:5173/). To create a production build in `dist/`, run `npm run build`.

## Gameplay

- Use **WASD** to move, **Shift** to sprint, and the **mouse** to look around. **Left-click** to attack. Five zombie bites end the run unless you heal.
- Press **E** to open doors and pick up items, **Tab** to open your inventory, and **M** to open the map. You can carry 3 items without a backpack, 6 with a small backpack, or 9 with a large one.
- Search houses for an axe. Hit a tree three times, then press **E** to collect the 3 wood it drops.
- Press **B** to select a floor (2 wood), wall (3), wall with a door (4), or roof (5). Left-click to place the piece. Press **R** to move a wall to another edge of the tile and **X** to exit placement mode. Roofs need two opposite walls for support.

Each run starts at a random point along a road. Zombies roam in groups, and you can explore cottages, workshops, and two-story farmhouses. Starting a new run resets the world.

## Unity village scene

`unity/` is a Unity 6.7 LTS project. The textured browser terrain, roads, buildings, interiors, and vegetation are included in `unity/Assets/Environment/Village.glb`. The GLB uses instancing for repeated trees and vegetation. Movement, zombie AI, inventory, collision, and building are implemented in the browser prototype. A Unity Web build is pending.

1. Add the `unity/` folder as a project in Unity Hub and open it with the Editor version listed in `unity/ProjectSettings/ProjectVersion.txt`.
2. Once glTFast imports the asset, open `Assets/Environment/VillagePreview.unity` or choose **Son Nobet → Open Village Preview**. The scene includes the village, a camera, and lighting.
3. To export the village again, start the development server, open `/?unity-export`, and call `await window.exportUnityVillage()` in the browser console to obtain the GLB data.

[Unity glTFast Editor import guide](https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.14/manual/ImportEditor.html)

Unity Pipeline is configured for local editor commands. Run `unity pipeline editors` to check the connection once the project is open.

## Performance and deployment

The browser prototype draws terrain details in regional GPU batches, skips distant groups of grass and shrubs, and limits the render buffer to about 3.7 million pixels at high resolutions. Zombies activate in regions near the player. Frame rates on target hardware are still unmeasured.

The current single-player game can be deployed by serving `dist/` as static files. When the Unity version is ready, create a release build with the Unity Web module and configure the host to serve the correct headers for the chosen compression format. [Unity Web deployment guide](https://docs.unity.com/en-us/engine/6000.0/manual/platform-specific/webgl/building-distribution/deploying)
