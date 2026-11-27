import test from 'node:test';
import assert from 'node:assert/strict';
import { getCommandMatrixCount, matchTrack1Command } from './commandConfig';
import {
  OFFLINE_NO_BYOK_BANGLA_ALERT,
  routeJarvisCommand,
} from './commandRouter';
import { DEFAULT_BYOK_CONFIG } from '../utils/telemetry';

test('commandConfig combinatorial matrix covers 1,500+ Bangla, Banglish, and English commands', () => {
  const total = getCommandMatrixCount();
  assert.ok(total >= 1500, `Expected >= 1500 commands, received ${total}`);
});

test('Track 1 matches Bangla hardware and game commands in < 15 ms with 0 MB RAM', () => {
  const volRes = routeJarvisCommand('ভলিউম কমাও', {
    byokConfig: DEFAULT_BYOK_CONFIG,
  });
  assert.equal(volRes.track, 'track_1');
  assert.equal(volRes.intentId, 'volume_down');
  assert.ok(volRes.latencyMs < 15);
  assert.equal(volRes.ramDeltaMb, 0);

  const gameRes = routeJarvisCommand('গেম মোড অন কর', {
    byokConfig: DEFAULT_BYOK_CONFIG,
  });
  assert.equal(gameRes.track, 'track_1');
  assert.equal(gameRes.intentId, 'game_fps_boost');
  assert.ok(gameRes.latencyMs < 15);
  assert.equal(gameRes.ramDeltaMb, 0);
});

test('Track 1 extracts Bangla WhatsApp recipient, time, and message body', () => {
  const res = routeJarvisCommand('রাত ৮টায় রফিককে মেসেজ দিস কাজ শেষ', {
    byokConfig: DEFAULT_BYOK_CONFIG,
  });

  assert.equal(res.track, 'track_1');
  assert.equal(res.intentId, 'schedule_whatsapp_message');
  assert.ok(res.scheduledTask);
  assert.equal(res.scheduledTask.recipient, 'রফিক');
  assert.equal(res.scheduledTask.scheduledTimeLabel, '8:00 PM');
  assert.ok(res.scheduledTask.title.includes('কাজ শেষ'));
});

test('Track 1 covers App Launcher, Phone Controls, and Focus/System actions', () => {
  assert.equal(matchTrack1Command('open whatsapp')?.intentId, 'launch_whatsapp');
  assert.equal(matchTrack1Command('ইউটিউব খোলো')?.intentId, 'launch_youtube');
  assert.equal(matchTrack1Command('screenshot nao')?.intentId, 'take_screenshot');
  assert.equal(matchTrack1Command('3 min micro pass')?.intentId, 'micro_pass_3m');
  assert.equal(matchTrack1Command('ram clean kor')?.intentId, 'ram_clean_freeze');
  assert.equal(matchTrack1Command('downloads organize kor')?.intentId, 'organize_storage');
});

test('Track 3 fires 0 ms offline Bangla TTS alert when no BYOK key is stored', () => {
  const res = routeJarvisCommand('আজকের ওয়েদার কেমন', {
    byokConfig: { ...DEFAULT_BYOK_CONFIG, hasStoredKey: false },
  });

  assert.equal(res.track, 'track_3');
  assert.equal(res.latencyMs, 0);
  assert.equal(res.outcome, 'blocked');
  assert.equal(res.banglaTts, OFFLINE_NO_BYOK_BANGLA_ALERT);
});

test('Track 2 routes complex multi-step command to Offline Tiny LLM with GBNF JSON and Rust RAM guard', () => {
  const res = routeJarvisCommand(
    'স্টাডি নোট গুছিয়ে রিমাইন্ডার দাও এবং ডাউনলোড ক্লিন কর',
    {
      byokConfig: DEFAULT_BYOK_CONFIG,
      activeForegroundApp: 'Free Fire MAX',
    }
  );

  assert.equal(res.track, 'track_2');
  assert.ok(res.latencyMs >= 220 && res.latencyMs <= 650);
  assert.equal(res.preservedForegroundApp, 'Free Fire MAX');
  assert.ok((res.frozenBackgroundApps?.length ?? 0) >= 2);
  assert.ok(res.gbnfJson);
  const parsed = JSON.parse(res.gbnfJson);
  assert.equal(parsed.foreground_preserved, 'Free Fire MAX');
  assert.equal(parsed.actions.length, 2);
});
