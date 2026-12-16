import test from 'node:test';
import { checkDistrict } from './helpers/townCheck.js';
import { buildStationYard, buildSidings } from '../src/scenes/town/stationYard.js';
import { buildStaffCarPark } from '../src/scenes/town/staffCarPark.js';

test('the station yard holds together', () => {
  checkDistrict('stationYard', buildStationYard, { lots: ['stationYard'] });
});
test('the sidings hold together', () => {
  checkDistrict('sidings', buildSidings, { lots: ['sidings'] });
});
test('the staff car park holds together', () => {
  checkDistrict('staffCarPark', buildStaffCarPark, { lots: ['staffCarPark'] });
});
