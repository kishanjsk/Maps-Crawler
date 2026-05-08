export function buildGrid(bounds, depth = 3) {
  const { north, south, east, west } = bounds;
  const cellsPerAxis = Math.max(1, Math.pow(2, depth));
  const latStep = (north - south) / cellsPerAxis;
  const lngStep = (east - west) / cellsPerAxis;
  const points = [];

  for (let i = 0; i < cellsPerAxis; i += 1) {
    for (let j = 0; j < cellsPerAxis; j += 1) {
      const lat = south + i * latStep + latStep / 2;
      const lng = west + j * lngStep + lngStep / 2;
      points.push({ lat, lng });
    }
  }

  return points;
}
