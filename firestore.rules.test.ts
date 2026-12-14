import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces rules_version 2 and strict user ownership isolation', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2'/);
  assert.match(rulesContent, /request\.auth\s*!=\s*null/);
  assert.match(rulesContent, /request\.auth\.uid\s*==\s*userId/);
  assert.match(rulesContent, /allow\s+read,\s*write:\s*if\s+false;/);
});

test('firestore.rules covers all user workspace subcollections', () => {
  const expectedCollections = [
    'preferences',
    'analyses',
    'comparisons',
    'products',
    'favorites',
    'activity',
    'notifications',
  ];

  for (const col of expectedCollections) {
    assert.ok(
      rulesContent.includes(`match /${col}/`),
      `Expected firestore.rules to declare rule for /${col}/`
    );
  }
});
