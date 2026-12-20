// Shared by the offline model generator and the collision / floor system.
// Units are local to the front-left corner, with negative Z pointing indoors.
export const designs = [
  { name: 'StudioUnit', span: 4, depth: 6, partition: 4, passages: [2.78], dividers: [2.2] },
  { name: 'PorchBungalow', span: 6, depth: 9, partition: 5.8, passages: [3.22, 4.38], dividers: [3.8] },
  { name: 'StandardFamilyBungalow', span: 8, depth: 10, partition: 6.8, passages: [2.42, 5.22, 6.38], dividers: [3, 5.8] },
  { name: 'OlderDuplexRental', span: 5, units: 2, depth: 7, partition: 3.8, passages: [2.52, 3.68], dividers: [3.1] },
  { name: 'ThreeStoreyApartment', span: 4, units: 2, levels: 3, depth: 6, partition: 3.8, passages: [2.68], dividers: [2.1] },
  { name: 'ApartmentBlock', span: 4, units: 3, levels: 3, depth: 7, partition: 4.8, passages: [2.68], dividers: [2.1] },
  { name: 'TinySingleRoom', span: 3.5, depth: 5, partition: 3, passages: [2.28], dividers: [] },
  { name: 'BudgetHouse', span: 5, depth: 6, partition: 2.8, passages: [2.22, 3.38], dividers: [2.8] },
  { name: 'BoardingHouse', span: 10, depth: 10, entry: 5 },
];

// Taller blocks reuse the same unit widths and stair landings.
designs.push({ ...designs[4], name: 'CornerFlats', levels: 4 });
designs.push({ ...designs[5], name: 'HarbourTower', levels: 5 });

export const plans = {
  0: 6, 3: 8, 4: 5, 5: 4, 6: 2, 7: 1, 8: 7, 9: 6, 11: 7, 12: 9, 13: 2,
  14: 8, 15: 5, 22: 10, 23: 4, 27: 8, 47: 3, 51: 3, 52: 7, 56: 5, 59: 2,
};
