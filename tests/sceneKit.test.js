import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInteractables } from '../src/scenes/sceneKit.js';

// The hint at the bottom of the screen ("Talk to the student") and what E does.
function rig() {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.6, 0);
  camera.lookAt(0, 1.6, -5);
  camera.updateMatrixWorld(true);
  const hud = {
    promptText: '',
    setPrompt(t) {
      this.promptText = t || '';
    },
  };
  return { hud, things: createInteractables({ view: { camera }, hud }) };
}

test('after a conversation the hint is about who is there now, not about who has left', () => {
  const { hud, things } = rig();
  let here = true;
  let used = 0;
  things.add({ pos: new THREE.Vector3(0, 1.6, -1.5), label: 'Talk to the student', enabled: () => here, use: () => (used += 1) });
  things.update(true);
  assert.equal(hud.promptText, 'Talk to the student');
  assert.ok(things.interact());
  // The conversation: the hint is hidden, and put back as it was when the box closes.
  hud.setPrompt('');
  things.update(false);
  assert.equal(hud.promptText, '');
  here = false; // they walked off
  hud.setPrompt('Talk to the student');
  things.update(true);
  assert.equal(hud.promptText, '', 'nobody is there');
  assert.equal(things.interact(), false);
  assert.equal(used, 1);
  // Still there: the hint comes back with them.
  things.update(false);
  here = true;
  things.update(true);
  assert.equal(hud.promptText, 'Talk to the student');
});

test('a hint somebody else has put up is left alone while there is nothing to use', () => {
  const { hud, things } = rig();
  things.update(true);
  hud.setPrompt('Stand up');
  things.update(true);
  things.update(true);
  assert.equal(hud.promptText, 'Stand up');
});
