/* Polished gold for the bottle cap, on the front page (stage.js) and the project page (bottle.js).
   Metal only looks like metal when it has something to reflect, so it gets its own small room: tall light panels
   and dark ones between them. On a round cap they become the bright and dark stripes of a real gold cap. */
import { GLTFLoader, Scene, Mesh, MeshBasicMaterial, MeshStandardMaterial, BoxGeometry, Color, BackSide, PMREMGenerator } from './vendor/three.bundle.js?v=7a8730b6';

export function shinyGold(renderer) {
  const room = new Scene(), paint = (c, k, o = {}) => new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), ...o });
  room.add(new Mesh(new BoxGeometry(30, 20, 30), paint('#a08f78', 1, { side: BackSide })));
  // A tall panel around the cap. 0 degrees is behind the viewer, minus is left, plus is right.
  const panel = (deg, wide, c, k) => { const a = deg * Math.PI / 180, m = new Mesh(new BoxGeometry(wide, 16, .1), paint(c, k)); m.position.set(Math.sin(a) * 9, 0, Math.cos(a) * 9); m.lookAt(0, 0, 0); room.add(m); };
  panel(36, 5.2, '#fff4e2', 3.6); panel(-112, 3.4, '#fff1dc', 3); panel(128, 2.6, '#ffeccf', 2.4); panel(-72, 4, '#c9b08c', 1.3);
  panel(-24, 5, '#6a5136', 1); panel(84, 4.4, '#5a4226', 1);
  panel(172, 6, '#ffefd6', 1.9); panel(-160, 3, '#c9b08c', 1.1);      // behind the cap: this is what its sloping top shows
  const top = new Mesh(new BoxGeometry(14, .1, 12), paint('#fff6e8', 1.9)); top.position.set(3, 9, 2); room.add(top);
  return new MeshStandardMaterial({ color: '#dcb980', metalness: 1, roughness: .27, envMap: new PMREMGenerator(renderer).fromScene(room, .025).texture, envMapIntensity: 1 });
}

// A 3D model. Next to every big .glb there can be a packed copy (.glb.gz, `packed` in site.json), about a third of the size.
export async function model(cfg) {
  const go = new GLTFLoader(); if (!cfg.packed || !('DecompressionStream' in window)) return go.loadAsync(cfg.model);
  try { const r = await fetch(cfg.packed); if (!r.ok) throw new Error(cfg.packed); return await go.parseAsync(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), ''); } catch (e) { console.warn(e); return go.loadAsync(cfg.model); }
}
