import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOrganizedMoveBatch,
  formatCountdownMmSs,
  formatMinutesAsHoursMins,
  generateParentUnlockCode,
  jarvisBridge,
  restoreFileFromRecycleBin,
  verifyParentUnlockCode,
} from './jarvisBridge';
import type { OrganizedFileItem } from '../types/jarvis';
import { DEFAULT_BYOK_CONFIG } from '../utils/telemetry';

test('generateParentUnlockCode and verifyParentUnlockCode enforce 6-digit validation', () => {
  const code = generateParentUnlockCode();
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyParentUnlockCode(code, code), true);
  assert.equal(verifyParentUnlockCode(code, '000000'), code === '000000');
  assert.equal(verifyParentUnlockCode(code, '123'), false);
  assert.equal(verifyParentUnlockCode(code, ''), false);
});

test('formatCountdownMmSs and formatMinutesAsHoursMins format cleanly', () => {
  assert.equal(formatCountdownMmSs(180), '03:00');
  assert.equal(formatCountdownMmSs(65), '01:05');
  assert.equal(formatCountdownMmSs(0), '00:00');
  assert.equal(formatMinutesAsHoursMins(138), '2h 18m');
  assert.equal(formatMinutesAsHoursMins(64), '1h 04m');
});

test('organizeStorage and undoFileMove transition file statuses cleanly', async () => {
  const seed: OrganizedFileItem[] = [
    {
      id: 'f1',
      fileName: 'Physics_Notes.pdf',
      sourceFolder: 'Downloads',
      targetFolder: 'Documents/Study',
      sizeLabel: '4.2 MB',
      status: 'cluttered',
    },
    {
      id: 'f2',
      fileName: 'Match_MVP.png',
      sourceFolder: 'Screenshots',
      targetFolder: 'Pictures/Gaming',
      sizeLabel: '1.8 MB',
      status: 'cluttered',
    },
  ];

  const organized = await jarvisBridge.organizeStorage({ files: seed });
  assert.equal(organized.movedCount, 2);
  assert.equal(
    organized.updatedFiles.every((f) => f.status === 'organized'),
    true
  );

  const undone = await jarvisBridge.undoFileMove({
    fileId: 'f1',
    files: organized.updatedFiles,
  });
  assert.equal(undone.restored, true);
  assert.equal(undone.fileName, 'Physics_Notes.pdf');
  assert.equal(
    undone.updatedFiles.find((f) => f.id === 'f1')?.status,
    'cluttered'
  );
  assert.equal(
    undone.updatedFiles.find((f) => f.id === 'f2')?.status,
    'organized'
  );
});

test('jarvisBridge web fallbacks handle Study Lock, Micro Pass, TTS shortcut, and BYOK routing', async () => {
  const lockRes = await jarvisBridge.toggleStudyLock({
    enabled: true,
    strictness: 'strict',
    windowStart24h: '18:30',
    windowEnd24h: '22:00',
    blockedPackages: ['com.facebook.katana', 'com.google.android.youtube'],
  });
  assert.equal(lockRes.enabled, true);
  assert.equal(lockRes.blockedCount, 2);

  const passRes = await jarvisBridge.requestMicroPass({
    durationSeconds: 180,
    remainingToday: 2,
  });
  assert.equal(passRes.granted, true);
  assert.equal(passRes.remainingAfter, 1);

  const ttsRes = await jarvisBridge.openSystemTtsSettings();
  assert.equal(ttsRes.opened, true);
  assert.equal(ttsRes.intentAction, 'com.android.settings.TTS_SETTINGS');

  const saveRes = await jarvisBridge.saveByokKey({
    provider: 'gemini',
    apiKey: 'AIzaSyDemoValidTestKey1234',
  });
  assert.equal(saveRes.hasStoredKey, true);

  const cmdRes = await jarvisBridge.executeCommand({
    commandText: 'আজকের ওয়েদার কেমন',
    byokConfig: {
      ...DEFAULT_BYOK_CONFIG,
      enabled: true,
      provider: 'gemini',
      hasStoredKey: true,
    },
  });
  assert.equal(cmdRes.track, 'track_3');
  assert.equal(cmdRes.outcome, 'escalated');
});

test('createOrganizedMoveBatch and restoreFileFromRecycleBin stay pure', () => {
  const seed: OrganizedFileItem[] = [
    {
      id: 'f9',
      fileName: 'Receipt.jpg',
      sourceFolder: 'Screenshots',
      targetFolder: 'Pictures/Receipts',
      sizeLabel: '820 KB',
      status: 'cluttered',
    },
  ];
  const moved = createOrganizedMoveBatch(seed, '2026-11-27T11:00:00.000Z');
  assert.equal(moved.movedCount, 1);
  assert.equal(seed[0].status, 'cluttered');

  const restored = restoreFileFromRecycleBin(moved.updatedFiles, 'f9');
  assert.equal(restored.restored, true);
  assert.equal(restored.updatedFiles[0].status, 'cluttered');
});

test('Adaptive Theme resolver respects System Auto, Dark, and Light overrides', async () => {
  const { resolveEffectiveTheme } = await import('../context/ThemeContext');
  assert.equal(resolveEffectiveTheme('system', true), 'dark');
  assert.equal(resolveEffectiveTheme('system', false), 'light');
  assert.equal(resolveEffectiveTheme('dark', false), 'dark');
  assert.equal(resolveEffectiveTheme('light', true), 'light');
});

test('jarvisBridge checkAllPermissions and openPermissionSettings track mandatory Android intents', async () => {
  const { getMissingMandatoryPermissions } = await import('./jarvisBridge');
  const snapshot = await jarvisBridge.checkAllPermissions();
  assert.equal(snapshot.permissions.length, 7);

  const missingBefore = getMissingMandatoryPermissions(snapshot.permissions);
  assert.ok(missingBefore.length >= 1);

  const redirectRes = await jarvisBridge.openPermissionSettings({
    permissionType: 'overlay',
  });
  assert.equal(redirectRes.opened, true);
  assert.equal(
    redirectRes.intentAction,
    'Settings.ACTION_MANAGE_OVERLAY_PERMISSION'
  );
});

