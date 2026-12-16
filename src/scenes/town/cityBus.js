import { Vector3 } from 'three';
import { BUS_STOPS } from './townPlan.js';
import { BUS_FARE, BUS_TIMES, BUS_MINUTES, CITY_BUS as W } from '../../data/bus.js';

// Getting across the city by bus: at every pole, pick a stop, pay, and you are there a little
// later. `poles`: where each pole stands, { id: { x, z } }, from streets.js.

export function createCityBus({ io, poles = {}, stops = BUS_STOPS }) {
  let ride = 0;
  const runs = () => {
    const m = io.minutes?.() ?? 720;
    return m >= BUS_TIMES.first && m <= BUS_TIMES.last;
  };
  const fare = (text) => text.replace('{fare}', String(BUS_FARE));

  function take(i) {
    const here = stops[i];
    if (!runs()) return void io.say?.(W.none);
    const on = stops.map((_, k) => (i + k) % stops.length).slice(1); // in the order it calls there
    const long = (k) => BUS_MINUTES.wait + BUS_MINUTES.stop * ((k - i + stops.length) % stops.length);
    io.choose?.({
      title: W.title.replace('{stop}', here.name),
      lines: W.lines.map(fare),
      options: on.map((k) => ({ id: stops[k].id, label: stops[k].name, note: W.note.replace('{n}', String(long(k))) })),
      onPick(id) {
        const k = stops.findIndex((q) => q.id === id);
        if (k < 0) return;
        if (!io.spend?.(BUS_FARE)) return void io.say?.(fare(W.broke));
        io.sound?.busDoor?.();
        io.wait?.({
          text: W.rides[ride++ % W.rides.length],
          minutes: long(k),
          then: () => {
            io.place?.({ x: stops[k].x, z: stops[k].z, yaw: stops[k].yaw + Math.PI });
            io.sound?.busDoor?.();
          },
        });
      },
    });
  }

  const spots = stops.map((q, i) => {
    const p = poles[q.id] || q;
    return { id: `cityBus:${q.id}`, pos: new Vector3(p.x, 1.6, p.z), radius: 2.8, minDot: 0.6, bonus: 0.1, label: () => W.label, use: () => take(i) };
  });
  return { spots, take };
}
