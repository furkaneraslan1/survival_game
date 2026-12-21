// Blackwood County planning draft. The sketch is the original 3.6 km drawing,
// in [east X, south Z] metres. The design grid keeps the same centre and north.
export const scale = 6000 / 3600;
export const sketch = {
  road: [
    [1178,1669],[1176,1553],[1203,1447],[1299,1399],[1389,1341],[1421,1234],
    [1331,1176],[1224,1149],[1107,1144],[996,1144],[900,1192],[809,1250],
    [703,1224],[698,1117],[650,1016],[538,1000],[480,1091],[474,1208],
    [490,1314],[517,1420],[522,1532],[453,1617],[347,1638],[235,1628],
    [134,1569],[38,1516],[-47,1447],[-132,1383],[-206,1303],[-286,1224],
    [-371,1160],[-483,1133],[-589,1112],[-701,1107],[-812,1107],[-919,1123],
    [-1025,1139],[-1100,1059],[-1110,953],[-1110,846],[-1094,740],[-1014,665],
    [-913,618],[-807,570],[-701,554],[-594,570],[-504,628],[-408,681],
    [-307,724],[-206,687],[-100,644],[1,687],[118,697],[241,697],
    [352,697],[464,681],[586,676],[714,676],[841,676],[948,676],
    [1054,633],[1118,543],[1001,490],[857,458],[740,442],[634,431],
    [522,426],[405,405],[299,389],[187,378],[70,368],[-52,352],
    [-158,341],[-270,336],[-382,330],[-488,309],[-600,283],[-717,267],
    [-828,240],[-935,203],[-1036,166],[-1142,118],[-1227,49],[-1291,-42],
    [-1302,-148],[-1205,-437],[-1205,-330],[-1146,-240],[-1029,-213],[-923,-192],
    [-816,-171],[-715,-123],[-604,-128],[-492,-150],[-386,-187],[-279,-208],
    [-178,-160],[-104,-80],[-61,21],[18,95],[120,143],[226,159],
    [332,175],[439,175],[545,164],[646,127],[747,84],[848,47],
    [960,21],[1066,10],[1172,-6],[1279,-6],[1385,-33],[1465,-107],
    [1422,-208],[1343,-282],[1247,-336],[1135,-373],[1029,-410],[912,-442],
    [795,-474],[689,-501],[582,-522],[476,-559],[354,-586],[237,-607],
    [125,-628],[13,-644],[-98,-665],[-205,-681],[-327,-697],[-433,-708],
    [-540,-719],[-662,-724],[-769,-729],[-875,-745],[-784,-814],[-667,-814],
    [-556,-814],[-444,-814],[-327,-809],[-215,-804],[-104,-804],[3,-798],
    [120,-793],[237,-782],[369,-777],[486,-772],[593,-772],[715,-772],
    [827,-772],[907,-851],[901,-958],[853,-1054],[832,-1096],
  ],
  endRoad: [[812,-1133],[690,-1251],[577,-1372],[471,-1417]],
  hospital: [[985,1557],[1074,1687],[1209,1755],[1157,1611],[1029,1529]],
  first: [
    [1402,967],[1564,1008],[1728,1039],[1775,1195],
    [1759,1352],[1650,1469],[1493,1500],[1360,1492],
  ],
  second: [
    [-1132,796],[-1202,662],[-1352,647],[-1503,670],[-1638,745],
    [-1714,881],[-1699,1031],[-1601,1152],[-1473,1242],[-1322,1265],
    [-1179,1212],[-1058,1114],[-1209,1107],[-1058,1122],[-998,1129],
  ],
  third: [
    [96,131],[140,36],[195,-49],[266,-125],[362,-170],[463,-175],
    [553,-120],[614,-39],[654,56],[614,152],[594,172],
  ],
  final: [
    [153,-1714],[247,-1660],[343,-1612],[460,-1553],[556,-1506],[651,-1458],
    [747,-1410],[683,-1325],[582,-1277],[470,-1272],[359,-1272],[247,-1266],
    [141,-1256],[24,-1240],[-83,-1240],[-200,-1245],[-301,-1282],[-348,-1378],
    [-306,-1479],[-269,-1580],[-210,-1670],[-104,-1702],
  ],
};

// Mark the arrival point inside each district separately from its outline.
export const landmarks = [
  {
    id: 'hospital', name: 'St. Alden Hospital', kind: 'hospital', x: 1840, z: 2720,
    note: 'Wake in Ward 3. Find supplies, follow the radio call and escape through triage.',
  },
  {
    id: 'first', name: 'Waterworks', kind: 'safe', x: 2590, z: 2080,
    note: 'First refuge. Guards cover the gate. Meet Mara, heal up and take on local supply runs.',
  },
  {
    id: 'second', name: 'Ironhaven', kind: 'safe', x: -2290, z: 1590,
    note: 'An industrial stronghold. Recover parts for the workshops and get a vehicle running.',
  },
  {
    id: 'third', name: 'The Citadel', kind: 'safe', x: 645, z: 20,
    note: 'Urban factions share the walls. Earn their trust to open a route north.',
  },
  {
    id: 'final', name: 'Eden', kind: 'safe', x: 240, z: -2400,
    note: 'The last refuge. Follow the mountain approach to uncover the source of the broadcasts.',
  },
];

const metres = ([x, z]) => [Math.round(x * scale), Math.round(z * scale)];
export const footprints = Object.fromEntries(landmarks.map(({ id }) => {
  // The eastern edge of Ironhaven doubles back on itself in the freehand input.
  // Omit that tiny loop in the filled district while leaving the source intact.
  const ring = id === 'second'
    ? sketch.second.filter((_, i) => i !== 11 && i !== 12)
    : sketch[id];
  return [id, ring.map(metres)];
}));

// Keep every road sample, including the short continuation into Eden.
// Each centre is an editable stop between the arrival and departure roads.
const road = [...sketch.road, ...sketch.endRoad];
const cuts = [0, 5, 38, 103, road.length];
const pin = ({ x, z }) => [x, z];
export const legs = landmarks.slice(1).map((next, i) => [
  pin(landmarks[i]),
  ...road.slice(cuts[i], cuts[i + 1]).map(metres),
  pin(next),
]);
