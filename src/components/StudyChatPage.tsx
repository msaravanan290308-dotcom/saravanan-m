import React, { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import type { AnalysisReport, ChatMessage, SavedQuestion, StudyMaterial, Subject } from '../types';
import { parseJsonResponse } from '../utils/analysisHelpers';

interface StudyChatPageProps {
  subject: Subject | null;
  report: AnalysisReport | null;
  materials: StudyMaterial[];
  savedQuestions: SavedQuestion[];
}

const SUGGESTIONS = [
  'Which questions are most important for my next exam?',
  'Give me the top questions from Unit 3.',
  'Find repeated 13 or 16-mark questions.',
  'Create a last-minute revision plan.',
  'Find questions that I have not prepared yet.',
];

export function StudyChatPage({ subject, report, materials, savedQuestions }: StudyChatPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: subject
        ? `Ask me anything about ${subject.subjectCode} — ${subject.subjectName}. I will ground my guidance in your uploaded materials, ranked question list, and saved study progress.`
        : 'Select a subject and upload study materials to get evidence-based exam prep answers tailored to your syllabus.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    const questionsSummary = report
      ? report.questions
          .slice(0, 20)
          .map(
            (q) =>
              `Q${q.questionNumber} [Unit ${q.unitNumber}, ${q.expectedMarks}m, ${q.priority}, ${q.questionType}, ${q.evidenceKind}, appeared ${q.appearances}x]: ${q.questionText}`
          )
          .join('\n')
      : '';

    const savedSummary = savedQuestions
      .slice(0, 30)
      .map((s) => `[${s.isPrepared ? 'Prepared' : 'NOT Prepared'} · Unit ${s.unitNumber} · ${s.priority}] ${s.questionText}`)
      .join('\n');

    const materialsSummary = materials
      .slice(0, 6)
      .map((m) => `(${m.fileName} - ${m.category}): ${m.extractedText.slice(0, 1500)}`)
      .join('\n\n');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          subject: subject
            ? {
                subjectName: subject.subjectName,
                subjectCode: subject.subjectCode,
                collegeName: subject.collegeName,
                examType: subject.examType,
              }
            : null,
          questionsSummary,
          savedSummary,
          materialsSummary,
        }),
      });
      const data = await parseJsonResponse<{ reply?: string }>(
        response,
        'Could not reach AI Study Chat.'
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.reply || 'No response received.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">AI Study Chat</h2>
        <p className="mt-1 text-sm text-slate-600">
          {subject
            ? `Grounded in ${subject.subjectCode} (${subject.subjectName}) · ${materials.length} document(s) · ${savedQuestions.length} saved question(s)`
            : 'Ask questions about your active subject, unit priorities, and revision plans.'}
        </p>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(prompt)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                Reviewing your subject materials...
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {error}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 flex items-center gap-3">
          <input
            type="text"
            aria-label="Ask StudyMate AI"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about unit priorities, repeated questions, or revision plans..."
            className="flex-1 h-11 px-4 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="h-11 px-5 inline-flex items-center gap-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
