import { expect, it } from 'vitest';
import { approvedChapters } from './approved-chapters';

// #112: en godkendt (låst) bog stod som "0 af N godkendt" på en anden enhed,
// fordi kapitellisten kun så på det, browseren huskede.
it('en låst bog har alle kapitler godkendt, også uden noget husket på enheden', () => {
  expect([...approvedChapters([0, 1, 2], true, [])]).toEqual([0, 1, 2]);
  expect([...approvedChapters([0, 1, 2], false, [1])]).toEqual([1]);
});
