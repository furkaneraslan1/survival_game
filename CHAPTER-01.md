# The Last Broadcast

[Play the opening](http://127.0.0.1:5173/?story) · Blackwood County · Day 1 · 06:12

You wake to the sound of your own heart monitor. The bed next to yours is empty. A voice on the ward radio is repeating the same instruction. Get out of St. Alden and find Gate 07.

The first decision is whether to stop for supplies. The second is which route to take. You can finish without killing anyone.

![Looking north from the hospital steps toward the water tower](assets/laurel-avenue.jpg)

<img src="assets/laurel.svg" alt="Laurel District evacuation plan. The hospital is in the south. The main road and western garden both lead north to the walled waterworks." width="460">

## The walk north

| Place | What the player sees | What the player can do |
| --- | --- | --- |
| Ward 03 | A monitor, a spare bed and a sealed sliding door | Pick up the bandage by the monitor. Try the inventory before opening the door. |
| Triage | A disused ward, one infected and green exit signs | Take drinking water and a crowbar, or run for the double doors. |
| Laurel Avenue | The number 07 on a water tower above a line of stalled vehicles | Follow the centre lines, weave past the concrete barriers and watch both sides of the street. |
| Memorial Garden | A footpath west of the ambulance, behind tall planters | Use cover to break sightlines. Search the supply table. Turn east at the north crossing. |
| Gate 07 | Two guards, two firing positions and a steel gate | Call the guards, wait for the gate and cross the threshold. They fire at approaching infected. |
| Waterworks | Clinic, bunks, garden beds, an intake desk and radio mast | Meet Mara and pick up a backpack. The player can stay in the refuge or ask to leave. |

**Controls** · Move with WASD. Hold Shift to run. Use E near doors, supplies and people. Left-click to strike. I opens the inventory. M shows your current position and facing on the route map. Space skips the wake-up shot.

## Where the opening ends

Mara knows who cleared the hospital last night. She also knows someone has just asked for you over its radio. The chapter ends on that revelation. A return trip to the ward, following the radio signal, is an option for a future chapter.

## Implementation notes

- The district occupies a hand-built stretch of about 60 × 150 metres. The overlay uses five drawing units per metre, with the origin at (320, 660). North points toward decreasing Z.
- The perimeter has physical walls and a working gate. Infected movement separately excludes the refuge, including the open threshold. No infected start inside. The gate closes after passage.
- The story shares the survivor picker, animation rigs, supply models, vitals and inventory with the open world. It runs in its own session. Reloading starts over. The existing account save and seeded world remain separate.
- Run `npm run test:chapter` to walk both routes, check the locked ward, use inventory and map controls, exercise the open gate and verify the final conversation.
