import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDurationHours } from '../src/lib/format-duration.mjs';

test('duration formatting is stable for hours, days, and absent values', () => {
    assert.equal(formatDurationHours(18.5), '18.5 h');
    assert.equal(formatDurationHours(52), '2 d 4 h');
    assert.equal(formatDurationHours(null), 'N/A');
    assert.equal(formatDurationHours(-1), 'N/A');
});
