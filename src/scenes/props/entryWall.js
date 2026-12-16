import * as THREE from 'three';
import { doorTexture } from '../../engine/textures.js';
import { CORRIDOR } from './corridor.js';
import { createChain } from '../../game/chain.js';
import { SIGNS } from '../../data/uiText.js';

// EXIT 0 has no way back: the passage the walk begins in ends in a wall, with the door you came
// in by shut in it and no handle on this side. It is there only until the first line is crossed,
// and it goes at the moment the player is moved by one cell, when it is round two corners.
//
// Its place: just behind the line across the first passage (src/game/loopSpace.js), so close
// that nobody can step back over that line.

export const ENTRY_WALL = { x: -createChain({ L: CORRIDOR.L, W: CORRIDOR.W, D: CORRIDOR.D }).MID - CORRIDOR.WALL_MARGIN, ahead: 1.1 }; // `ahead`: metres past the line where the walk begins

function plate(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e7e1';
  g.fillRect(0, 0, 256, 48);
  g.strokeStyle = '#7b8085';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 253, 45);
  g.fillStyle = '#34393d';
  g.font = 'bold 25px Helvetica, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 25, 236);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildEntryWall({ maps = {} } = {}) {
  const { W, H, M } = CORRIDOR;
  const X = ENTRY_WALL.x;
  const group = new THREE.Group();
  group.name = 'entryWall';
  const basic = (opts) => new THREE.MeshBasicMaterial(opts);

  const wall = new THREE.PlaneGeometry(W, H);
  const uv = wall.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * W) / M); // tiles the size they are everywhere else
  const tiles = new THREE.Mesh(wall, basic({ map: maps.wall || null, color: maps.wall ? '#ffffff' : '#ecedea' }));
  tiles.rotation.y = Math.PI / 2;
  tiles.position.set(X, H / 2, W / 2);
  group.add(tiles);

  const frame = basic({ color: '#6d7276' });
  const dark = basic({ color: '#85898d' });
  const leafFace = basic({ map: typeof document === 'undefined' ? null : doorTexture() });
  const box = (mat, sx, sy, sz, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  const z = W / 2;
  box([leafFace, dark, dark, dark, dark, dark], 0.05, 2.1, 1.1, X + 0.03, 1.05, z);
  for (const s of [-1, 1]) box(frame, 0.09, 2.18, 0.08, X + 0.03, 1.09, z + s * 0.59);
  box(frame, 0.09, 0.08, 1.26, X + 0.03, 2.14, z);
  box(basic({ color: '#b23a2e' }), 0.05, 0.06, 0.16, X + 0.04, 2.3, z); // the lamp: shut
  if (typeof document !== 'undefined') {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.116), basic({ map: plate(SIGNS.entryDoor) }));
    sign.rotation.y = Math.PI / 2;
    sign.position.set(X + 0.06, 1.62, z);
    group.add(sign);
  }
  group.visible = false;
  return { group, x: X };
}
