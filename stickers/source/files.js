// The shape of the T-shirt and the list of stickers. shirt.bin.gz holds every column as steps from the row above it, low bytes first; that packs three times smaller.
import list from './list.json';
const file = await (window.shirtFile || fetch('shirt.bin.gz')); if (!file.ok) throw new Error('shirt.bin.gz');
const raw = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), TYPE = { int16: Int16Array, int8: Int8Array, uint16: Uint16Array, uint8: Uint8Array };
export const shape = {}; let at = 0;
for (const [name, type, wide, n] of list.shape) {
  const a = shape[name] = new TYPE[type](n), rows = n / wide, two = a.BYTES_PER_ELEMENT === 2;
  for (let c = 0; c < wide; c++) { let v = 0; for (let r = 0; r < rows; r++) { v += two ? raw[at + r] | raw[at + rows + r] << 8 : raw[at + r]; a[r * wide + c] = v; } at += rows * a.BYTES_PER_ELEMENT; }
}
export default list;
