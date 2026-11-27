import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HARDWARE_PROFILE,
  DEFAULT_TELEMETRY_SNAPSHOT,
  buildCompactStatusBadges,
  computeNestedRadius,
  formatCompactMemoryBadge,
  formatMemoryUsage,
  getNextTabId,
  sanitizeNoHyphens,
} from './telemetry';

test('formatMemoryUsage renders two-decimal GB ratio and clamps invalid inputs', () => {
  assert.equal(formatMemoryUsage(3.42, 8), '3.42 / 8.00 GB');
  assert.equal(formatMemoryUsage(12, 8), '8.00 / 8.00 GB');
  assert.equal(formatMemoryUsage(-1.5, 8), '0.00 / 8.00 GB');
});

test('buildCompactStatusBadges returns zero-truncation compact badges with zero hyphens', () => {
  const badges = buildCompactStatusBadges(
    DEFAULT_HARDWARE_PROFILE,
    DEFAULT_TELEMETRY_SNAPSHOT
  );

  assert.deepEqual(badges, ['NPU', '3.42/8G', 'BN TTS']);
  for (const badge of badges) {
    assert.equal(badge.includes('-'), false);
  }
});

test('formatCompactMemoryBadge handles integer and decimal total RAM', () => {
  assert.equal(formatCompactMemoryBadge(3.42, 8), '3.42/8G');
  assert.equal(formatCompactMemoryBadge(4.1, 12), '4.10/12G');
});

test('sanitizeNoHyphens removes hyphens and collapses extra whitespace', () => {
  assert.equal(sanitizeNoHyphens('Whisper-Small  ONNX-CPU'), 'Whisper Small ONNX CPU');
});

test('computeNestedRadius enforces inner = max(0, outer - gap)', () => {
  assert.equal(computeNestedRadius(20, 8), 12);
  assert.equal(computeNestedRadius(16, 8), 8);
  assert.equal(computeNestedRadius(8, 12), 0);
});

test('getNextTabId cycles cleanly forward and backward across the 4 tabs', () => {
  assert.equal(getNextTabId('core', 'next'), 'focus');
  assert.equal(getNextTabId('hub', 'next'), 'core');
  assert.equal(getNextTabId('core', 'prev'), 'hub');
  assert.equal(getNextTabId('organizer', 'prev'), 'focus');
});
