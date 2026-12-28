/* A TV screen is the one thing in a living room whose size everybody knows: the number on the box is its diagonal, in inches.
   Nobody taps corner to corner though — they tap from one side of the screen to the other, which is the width. So the diagonal
   has to be turned into the width before it can put the room right. Everything here is plain arithmetic, on the device, no network. */
export const INCH = 2.54;
/* the sizes screens are actually sold in, from a small bedroom set to a large living-room one */
export const SIZES = [32, 40, 43, 49, 50, 55, 65, 75];
/* a modern screen is 16 wide to 9 high, so its diagonal is sqrt(16² + 9²) = 18.36 of those parts */
const DIAG = Math.hypot(16, 9);
export const widthOf = d => d * INCH * (16 / DIAG);
export const heightOf = d => d * INCH * (9 / DIAG);
/* the other way round: a width someone measured, back to the size written on the box */
export const sizeOf = cm => { const d = cm / INCH * (DIAG / 16); return SIZES.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a, SIZES[0]); };
