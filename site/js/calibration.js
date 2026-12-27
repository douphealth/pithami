// A pose solved from default handles is not a user-confirmed calibration.
export function fourCorners(points, confirmed) {
  if (!points || points.length !== 4 || ![0,1,2,3].every(i => confirmed.has(i))) return false;
  if (!points.every(p => p?.length === 2 && p.every(Number.isFinite))) return false;
  const signs = points.map(([x,y],i) => {
    const [u,v] = points[(i+1)%4], [a,b] = points[(i+2)%4];
    return (u-x)*(b-v) - (v-y)*(a-u);
  });
  return signs.every(v=>v>1e-8) || signs.every(v=>v< -1e-8);
}
