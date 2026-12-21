# Survivor studio

Open [the viewer](http://127.0.0.1:5173/casting.html) on the development server. Camera, gear and selected motion are encoded in the URL. The shortlist is per browser. The production build includes the ten models and portraits. The full studio remains development-only.

## Sources

Each asset package in this preview costs $0.

| Component | Origin | License | Adaptation |
| --- | --- | --- | --- |
| Ten characters, Idle, Walk, Wave | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) via [Avatar Studio](https://github.com/memoriesrohit/avatar-studio/tree/2fd9ec82fbe1613d40ae38aadcca3f410725f740) | MIT, [Microsoft notice](THIRD_PARTY_NOTICES.md) and [Rohit Biradar notice](LICENSE) | Kept original clothes, removed unused outfits and face shapes, converted walk to in-place, rendered portraits |
| Patrol, Jog, Sprint, Crouch, CrouchIdle, Pickup, Cross, Hit, Repair, Death | [Quaternius Universal Animation Library Standard](https://quaternius.com/packs/universalanimationlibrary.html) | CC0 | Sampled at 30 Hz and retargeted to each skeleton |
| Hook, Search, Throw, Chop, Carry, Climb | [Quaternius Universal Animation Library 2 Standard](https://quaternius.com/packs/universalanimationlibrary2.html) | CC0 | Sampled at 30 Hz and retargeted to each skeleton |
| Backpack E3 | [YOTE military backpack (repro)](https://sketchfab.com/3d-models/yote-military-backpack-repro-f715167acdb24174a6258f31057e593b) by weedlog | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Existing game model compressed and scaled, with a spine mount and procedural straps |

The studio and selection screen preview 16 clips. The game uses 32 clips per model, including the preview set and 16 additional gameplay poses. Cross, Hook, Carry, Throw, Patrol and Repair are motion previews and introduce no new combat or inventory systems. Retargeted motions for melee, vehicles, jumping, recovery and supplies come from the project's original Pinstripe and survivor motion files. The bake solves hand and foot placement against the original vehicle animations. Both MIT notices are included in the game's credits.

The [welcome artwork](../welcome.webp) was generated with the built-in imagegen tool and encoded as WebP. The production prompt was

> Ultra wide 16:9 horizontal full bleed key art for an original grounded survival game, an atmospheric cinematic digital matte painting with fine hand-painted details. At right third, a lone adult Black male survivor with close cropped hair, faded dark denim jacket and a worn olive canvas hiking backpack seen from behind in three-quarter silhouette, facing a long abandoned cracked road descending through pine woods into a small overgrown village. A rusted car and distant tiny silhouettes of shambling infected on the road, collapsed power lines, a single lookout tower with a tiny red warning light and drifting smoke, distant city and rolling forested mountains vanishing into luminous mist. Low golden amber sunrise catching the edges of his jacket and trees against cool deep desaturated teal-green shadows. Beautiful depth, hazy light shafts and film grain. Strong composition: place survivor entirely at 72% across frame, from just above knees to head, medium-large, horizon center. Keep the entire left 42% very dark, quiet and low contrast with shadowy pine trunks to accommodate a title added later. No typography, letters, logos, UI, watermarks, borders, inset or collage. Widescreen landscape.

## Rebuild

The prepared GLBs and portraits need only the ordinary game dependencies for viewing. To regenerate them, place the following inputs under the ignored directory `assets/local/casting/` from the linked revisions.

- Copy `LICENSE` and `THIRD_PARTY_NOTICES.md` from Avatar Studio.
- Copy the Avatar Studio models for andre, carlos, emma, ethan, hannah, mei and priya with suffix `_casual.glb`, plus leo, noah and ryan with suffix `_smart.glb`.
- Extract the two in-place files `UAL1_Standard.glb` and `UAL2_Standard.glb` from the Unreal-Godot folders in the [Ludots animation archives](https://github.com/MightyBubble/Ludots-Assets/tree/fab331eff1cb9c552c60399ea10186ef675cd460/animations).

From the repository root with Node 26 and game dependencies installed, run

```sh
npm install --prefix assets/local/casting --no-save --ignore-scripts @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1
node scripts/bake-casting.mjs
node scripts/casting-portraits.mjs
node scripts/test-casting.mjs
```

The last two scripts use an isolated Vite server and installed Edge on Windows or Chrome elsewhere. Set CAST_BROWSER to chrome or msedge to select the test browser.
