export type PomodoroMode = 'focus' | 'short_break' | 'long_break';
export type PomodoroPreset = 'classic' | 'deep';

export interface PomodoroDurations {
  focus: number; // seconds
  short_break: number;
  long_break: number;
}

export const POMODORO_PRESETS: Record<PomodoroPreset, { label: string; durations: PomodoroDurations }> = {
  classic: {
    label: '25 / 5',
    durations: {
      focus: 25 * 60,
      short_break: 5 * 60,
      long_break: 15 * 60,
    },
  },
  deep: {
    label: '50 / 10',
    durations: {
      focus: 50 * 60,
      short_break: 10 * 60,
      long_break: 20 * 60,
    },
  },
};

export interface PomodoroDailyStats {
  dateKey: string; // YYYY-MM-DD
  completedSessions: number;
  focusedMinutes: number;
}

const STORAGE_KEY = 'studymate_pomodoro_stats_v1';

export function getTodayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getProgressRatio(remainingSeconds: number, durationSeconds: number): number {
  if (durationSeconds <= 0) return 0;
  const elapsed = durationSeconds - Math.max(0, remainingSeconds);
  return Math.min(1, Math.max(0, elapsed / durationSeconds));
}

export function getNextPomodoroMode(currentMode: PomodoroMode, completedFocusCount: number): PomodoroMode {
  if (currentMode === 'focus') {
    return completedFocusCount > 0 && completedFocusCount % 4 === 0 ? 'long_break' : 'short_break';
  }
  return 'focus';
}

export function getModeLabel(mode: PomodoroMode): string {
  if (mode === 'focus') return 'Focus Session';
  if (mode === 'short_break') return 'Short Break';
  return 'Long Break';
}

export function loadDailyStats(dateKey: string = getTodayKey()): PomodoroDailyStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { dateKey, completedSessions: 0, focusedMinutes: 0 };
    const parsed = JSON.parse(raw) as Partial<PomodoroDailyStats>;
    if (parsed.dateKey !== dateKey) {
      return { dateKey, completedSessions: 0, focusedMinutes: 0 };
    }
    return {
      dateKey,
      completedSessions: Math.max(0, Number(parsed.completedSessions) || 0),
      focusedMinutes: Math.max(0, Number(parsed.focusedMinutes) || 0),
    };
  } catch {
    return { dateKey, completedSessions: 0, focusedMinutes: 0 };
  }
}

export function saveDailyStats(stats: PomodoroDailyStats): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or private-browsing failures
  }
}
