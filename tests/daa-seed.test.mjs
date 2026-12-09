import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_CATALOG } from '../src/lib/courses.mjs';
import { DAA_SEEDED_KNOWLEDGE } from '../src/lib/daa-seed-metadata.mjs';
import { makeKnowledgeRecords, UNITS } from '../scripts/seed-daa.js';

const scriptsDirectory = fileURLToPath(new URL('../scripts', import.meta.url));

function seedScripts(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) return seedScripts(path);
        return /\.(?:js|mjs)$/.test(entry.name) ? [path] : [];
    });
}

test('every canonical DAA seed entry maps to a topic in its unit', () => {
    const records = makeKnowledgeRecords();
    assert.ok(records.length > 0);
    for (const record of records) {
        const unit = UNITS.find(({ unitNumber }) => unitNumber === record.unitNumber);
        assert.ok(unit?.topics.includes(record.topic), `DAA Unit ${record.unitNumber}: unknown topic ${record.topic}`);
        assert.doesNotMatch(record.title, /^Academic doubt/i);
    }
});

test('all legacy and improvements DAA knowledge fixtures use canonical questions and catalog topics', () => {
    const daaCourse = COURSE_CATALOG.find(({ code }) => code === 'DAA');
    assert.ok(Object.keys(DAA_SEEDED_KNOWLEDGE).length > 0);
    for (const [demoKey, entry] of Object.entries(DAA_SEEDED_KNOWLEDGE)) {
        const unit = daaCourse.units.find(({ unitNumber }) => unitNumber === entry.unitNumber);
        assert.ok(unit?.topics.includes(entry.topic), `${demoKey}: unknown Unit ${entry.unitNumber} topic ${entry.topic}`);
        assert.doesNotMatch(entry.title, /^Academic doubt/i);
        assert.doesNotMatch(entry.question, /^Academic doubt/i);
    }

    const facultySeed = readFileSync(join(scriptsDirectory, 'seed-faculty-cr.js'), 'utf8');
    const improvementsSeed = readFileSync(join(scriptsDirectory, 'seed-improvements.js'), 'utf8');
    assert.match(facultySeed, /DAA_SEEDED_KNOWLEDGE\['demo:knowledge:floyd-warshall'\]/);
    assert.match(improvementsSeed, /DAA_SEEDED_KNOWLEDGE\['improvements:knowledge:04'\]/);
});

test('seed scripts contain no templated Academic doubt titles or question prompts', () => {
    for (const path of seedScripts(scriptsDirectory)) {
        const source = readFileSync(path, 'utf8');
        assert.doesNotMatch(source, /(?:title|description):\s*`Academic doubt/i, path);
        assert.doesNotMatch(source, /title:\s*['"]Academic doubt/i, path);
    }
});
