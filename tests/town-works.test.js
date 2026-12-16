import test from 'node:test';
import { checkDistrict } from './helpers/townCheck.js';
import { buildWorks } from '../src/scenes/town/worksYard.js';
import { buildDepartment } from '../src/scenes/town/department.js';

test('the works yard holds together', () => {
  checkDistrict('works', buildWorks, { lots: ['works'] });
});

test('the Department of Works holds together', () => {
  checkDistrict('department', buildDepartment, { lots: ['department'] });
});
