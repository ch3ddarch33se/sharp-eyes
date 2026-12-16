import test from 'node:test';
import assert from 'node:assert/strict';
import { understand } from '../src/game/requests.js';

test('the requests a player makes are understood', () => {
  for (const [typed, want] of [
    ['follow me', { do: 'follow', where: '' }],
    ['Follow me!', { do: 'follow', where: '' }],
    ['come with me', { do: 'follow', where: '' }],
    ['walk with me', { do: 'follow', where: '' }],
    ['please come with me', { do: 'follow', where: '' }],
    ['lets go', { do: 'follow', where: '' }],
    ["let's go", { do: 'follow', where: '' }],
    ['wait here', { do: 'wait', where: '' }],
    ['stay', { do: 'wait', where: '' }],
    ['stay here', { do: 'wait', where: '' }],
    ['can you wait for me', { do: 'wait', where: '' }],
    ['go home', { do: 'go', where: 'home' }],
    ['you should go home', { do: 'go', where: 'home' }],
    ['go to the school', { do: 'go', where: 'school' }],
    ['head to the square', { do: 'go', where: 'square' }],
    ['go to skool', { do: 'go', where: 'school' }],
    ['meet me at the square', { do: 'go', where: 'square' }],
    ['meet me by the kiosk', { do: 'go', where: 'kiosk' }],
    ['meet me at the bench', { do: 'go', where: 'bench' }],
    ['go to the park', { do: 'go', where: 'park' }],
    ['leave me alone', { do: 'leave', where: '' }],
    ['go away', { do: 'leave', where: '' }],
    ['get lost', { do: 'leave', where: '' }],
  ]) assert.deepEqual(understand(typed), want, typed);
});

test('questions and statements are not orders', () => {
  for (const typed of ['where is the school', 'how do i go to the school', 'i want to go home', 'can i come with you', 'where do i go',
    'follow the rules', 'wait what', 'wait, why?', 'stay safe out there', 'the walk', 'go', 'what', '', null, 'do you go to school',
    'how do i get out', 'i am going home', 'are you going home']) {
    assert.equal(understand(typed), null, String(typed));
  }
});
