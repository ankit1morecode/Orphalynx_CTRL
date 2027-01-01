const displayNames = new Map([
  ['CTRL-01', 'Atlas'],
  ['GW-01', 'Beacon'],
  ['PEER-01', 'Sentinel'],
  ['PEER-02', 'Scout'],
  ['PEER-03', 'Mirage'],
  ['PEER-04', 'Anchor'],
]);

export function deviceName(id, fallback = id) {
  return displayNames.get(id) ?? fallback;
}
