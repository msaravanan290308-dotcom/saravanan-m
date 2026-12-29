import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTimer,
  getModeLabel,
  getNextPomodoroMode,
  getProgressRatio,
  getTodayKey,
  POMODORO_PRESETS,
} from './pomodoro';

test('formatTimer renders zero-padded MM:SS values safely', () => {
  assert.equal(formatTimer(25 * 60), '25:00');
  assert.equal(formatTimer(65), '01:05');
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(-10), '00:00');
});

test('getProgressRatio clamps cleanly between 0 and 1', () => {
  assert.equal(getProgressRatio(1500, 1500), 0);
  assert.equal(getProgressRatio(750, 1500), 0.5);
  assert.equal(getProgressRatio(0, 1500), 1);
  assert.equal(getProgressRatio(-5, 1500), 1);
  assert.equal(getProgressRatio(10, 0), 0);
});

test('getNextPomodoroMode switches to long break every 4th focus session', () => {
  assert.equal(getNextPomodoroMode('focus', 1), 'short_break');
  assert.equal(getNextPomodoroMode('focus', 2), 'short_break');
  assert.equal(getNextPomodoroMode('focus', 3), 'short_break');
  assert.equal(getNextPomodoroMode('focus', 4), 'long_break');
  assert.equal(getNextPomodoroMode('short_break', 1), 'focus');
  assert.equal(getNextPomodoroMode('long_break', 4), 'focus');
});

test('presets and date key formatting are valid', () => {
  assert.equal(POMODORO_PRESETS.classic.durations.focus, 1500);
  assert.equal(POMODORO_PRESETS.deep.durations.focus, 3000);
  assert.equal(getModeLabel('focus'), 'Focus Session');
  assert.equal(getTodayKey(new Date(2026, 11, 27)), '2026-12-27');
});
