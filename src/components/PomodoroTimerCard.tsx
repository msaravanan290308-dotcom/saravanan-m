import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react';
import type { Subject } from '../types';
import {
  formatTimer,
  getModeLabel,
  getNextPomodoroMode,
  getProgressRatio,
  getTodayKey,
  loadDailyStats,
  POMODORO_PRESETS,
  saveDailyStats,
} from '../utils/pomodoro';
import type { PomodoroDailyStats, PomodoroMode, PomodoroPreset } from '../utils/pomodoro';

interface PomodoroTimerCardProps {
  activeSubject: Subject | null;
}

const MODE_TABS: Array<{ id: PomodoroMode; label: string }> = [
  { id: 'focus', label: 'Focus' },
  { id: 'short_break', label: 'Short Break' },
  { id: 'long_break', label: 'Long Break' },
];

function playCompletionChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.56);
    window.setTimeout(() => void ctx.close(), 700);
  } catch {
    // Audio playback may be blocked until user interacts
  }
}

export function PomodoroTimerCard({ activeSubject }: PomodoroTimerCardProps) {
  const [preset, setPreset] = useState<PomodoroPreset>('classic');
  const [mode, setMode] = useState<PomodoroMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(POMODORO_PRESETS.classic.durations.focus);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [stats, setStats] = useState<PomodoroDailyStats>(() => loadDailyStats());

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const duration = POMODORO_PRESETS[preset].durations[mode];
  const progress = getProgressRatio(secondsLeft, duration);

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progress);
  const isBreak = mode !== 'focus';

  // Tick timer smoothly every second while running
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  // Handle phase completion when countdown hits 0
  useEffect(() => {
    if (!isRunning || secondsLeft > 0) return;

    setIsRunning(false);
    if (soundRef.current) playCompletionChime();

    let nextCompleted = stats.completedSessions;
    if (mode === 'focus') {
      const addedMinutes = Math.round(POMODORO_PRESETS[preset].durations.focus / 60);
      nextCompleted = stats.completedSessions + 1;
      const updatedStats: PomodoroDailyStats = {
        dateKey: getTodayKey(),
        completedSessions: nextCompleted,
        focusedMinutes: stats.focusedMinutes + addedMinutes,
      };
      setStats(updatedStats);
      saveDailyStats(updatedStats);
      setStatusMessage('Focus session complete. Take a short break.');
    } else {
      setStatusMessage('Break complete. Ready for your next focus session.');
    }

    const nextMode = getNextPomodoroMode(mode, nextCompleted);
    setMode(nextMode);
    setSecondsLeft(POMODORO_PRESETS[preset].durations[nextMode]);
  }, [isRunning, secondsLeft, mode, preset, stats]);

  const handleModeChange = (nextMode: PomodoroMode) => {
    setIsRunning(false);
    setStatusMessage('');
    setMode(nextMode);
    setSecondsLeft(POMODORO_PRESETS[preset].durations[nextMode]);
  };

  const handlePresetChange = (nextPreset: PomodoroPreset) => {
    setIsRunning(false);
    setStatusMessage('');
    setPreset(nextPreset);
    setSecondsLeft(POMODORO_PRESETS[nextPreset].durations[mode]);
  };

  const handleReset = () => {
    setIsRunning(false);
    setStatusMessage('');
    setSecondsLeft(POMODORO_PRESETS[preset].durations[mode]);
  };

  const handleSkip = () => {
    setIsRunning(false);
    setStatusMessage('');
    const nextMode = getNextPomodoroMode(mode, stats.completedSessions);
    setMode(nextMode);
    setSecondsLeft(POMODORO_PRESETS[preset].durations[nextMode]);
  };

  return (
    <section
      aria-label="Pomodoro study timer"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
    >
      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Study Timer
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {activeSubject
                ? `${activeSubject.subjectCode} · ${getModeLabel(mode)}`
                : getModeLabel(mode)}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg" role="group" aria-label="Timer duration preset">
              {(['classic', 'deep'] as PomodoroPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePresetChange(key)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    preset === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {POMODORO_PRESETS[key].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label={soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Timer mode">
          {MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => handleModeChange(tab.id)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Circular Progress Countdown */}
        <div className="my-5 flex flex-col items-center justify-center">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 132 132" aria-hidden="true">
              <circle
                cx="66"
                cy="66"
                r={ringRadius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="7"
              />
              <circle
                cx="66"
                cy="66"
                r={ringRadius}
                fill="none"
                stroke={isBreak ? '#059669' : '#2563eb'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                data-testid="pomodoro-time"
                className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums"
              >
                {formatTimer(secondsLeft)}
              </span>
              <span className="mt-1 text-[11px] font-medium text-slate-500">
                {isRunning ? (isBreak ? 'Resting' : 'Focusing') : 'Paused'}
              </span>
            </div>
          </div>

          {statusMessage && (
            <p className="mt-2 text-xs font-medium text-blue-700 text-center">{statusMessage}</p>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            aria-label="Reset timer"
            onClick={handleReset}
            className="h-10 w-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusMessage('');
              setIsRunning((prev) => !prev);
            }}
            className={`h-10 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isBreak ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Start
              </>
            )}
          </button>

          <button
            type="button"
            aria-label="Skip to next phase"
            onClick={handleSkip}
            className="h-10 w-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Daily Progress Footer */}
      <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
        <span>
          Today: <strong className="font-mono text-slate-900 tabular-nums">{stats.completedSessions}</strong> session{stats.completedSessions === 1 ? '' : 's'}
        </span>
        <span>
          <strong className="font-mono text-slate-900 tabular-nums">{stats.focusedMinutes}</strong> min focused
        </span>
      </div>
    </section>
  );
}
