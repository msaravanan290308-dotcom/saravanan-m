import { ArrowRight, BookOpenCheck, FileSearch, FileText, GraduationCap, ShieldCheck } from 'lucide-react';
import type { PageId } from '../types';
import { BrandIcon, BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onEnterDemo: () => void;
  isAuthenticated: boolean;
}

export function HomePage({ onNavigate, onEnterDemo, isAuthenticated }: HomePageProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home');
            }}
            aria-label="StudyMate AI Home"
            className="whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-transform duration-150 hover:scale-[1.02]"
          >
            <BrandLogo variant="light" size="md" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#features" className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#transparency" className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0">
              Accuracy
            </a>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="hover:text-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'signup')}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? 'Open Dashboard' : 'Get Started'}
          </button>
        </div>
      </header>

      {/* Hero Split */}
      <section id="top" className="max-w-6xl mx-auto px-6 pt-16 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-700 tracking-wide mb-4">
              College Exam Preparation Assistant
            </p>
            <h1
              className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
            >
              Prepare smarter using your own papers and syllabus
            </h1>
            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
              StudyMate AI reads your college previous-year question papers, lecturer notes, and unit
              syllabus to rank likely high-value questions with clear source citations and zero guesswork.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? 'upload' : 'signup')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Start Exam Analysis
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onEnterDemo}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Sample Workspace
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>PDF & scanned OCR</span>
              <span aria-hidden="true">·</span>
              <span>Unit-wise mark patterns</span>
              <span aria-hidden="true">·</span>
              <span>Printable PDF export</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/hero_exam_prep_1798382517013.jpg"
                alt="Organized college study desk with engineering textbooks, syllabus pages, and tablet diagram"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width evidence summary strip below hero split */}
        <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">7</p>
            <p className="mt-1 text-sm text-slate-600">Document types supported</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">2–16</p>
            <p className="mt-1 text-sm text-slate-600">Mark-tier pattern detection</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">100%</p>
            <p className="mt-1 text-sm text-slate-600">Source-traced citations</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">PDF</p>
            <p className="mt-1 text-sm text-slate-600">Clean printable export sheets</p>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="bg-slate-50 border-y border-slate-200 py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              A clear workflow from raw PDFs to exam readiness
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Every recommendation is tied directly to the materials you upload for your college,
              department, semester, and subject code.
            </p>
          </div>

          <div className="mt-12 grid md:grid-cols-4 gap-8">
            {[
              {
                num: '01',
                title: 'Enter Academic Profile',
                desc: 'Save college, university, department, exam pattern, total marks, and unit titles once.',
              },
              {
                num: '02',
                title: 'Upload Study Materials',
                desc: 'Add previous-year PDFs, scanned handwritten notes, lecturer lists, and syllabus sheets.',
              },
              {
                num: '03',
                title: 'Evidence-Based Ranking',
                desc: 'Identify repeated questions, rephrased themes, unit weightage, and mark patterns.',
              },
              {
                num: '04',
                title: 'Revise & Export PDF',
                desc: 'Generate exam-ready answers, ask the study chat, track progress, and print clean PDFs.',
              },
            ].map((step) => (
              <div key={step.num} className="pt-4 border-t border-slate-300">
                <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  {step.num}
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Details */}
      <section id="features" className="max-w-6xl mx-auto px-6 py-20">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="border border-slate-200 rounded-xl p-6 bg-white">
            <FileSearch className="w-5 h-5 text-blue-600" />
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              OCR & Multi-PDF Extraction
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Extracts text from digital PDFs and scanned classroom notes while tagging page markers
              for verifiable citations.
            </p>
          </div>
          <div className="border border-slate-200 rounded-xl p-6 bg-white">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              College-Specific Weighting
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Prioritizes recent college question papers, repeated derivations, and lecturer-emphasized
              topics over generic lists.
            </p>
          </div>
          <div className="border border-slate-200 rounded-xl p-6 bg-white">
            <BookOpenCheck className="w-5 h-5 text-blue-600" />
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              Separated AI Explanations
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Request simple, step-by-step, or mark-sized answers with source excerpts cleanly separated
              from AI tutoring notes.
            </p>
          </div>
          <div className="border border-slate-200 rounded-xl p-6 bg-white">
            <FileText className="w-5 h-5 text-blue-600" />
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              Printable Study Sheets
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Export unit-wise lists, priority rankings, Q&amp;A sheets, or your personal saved study
              list as a clean A4 PDF.
            </p>
          </div>
        </div>
      </section>

      {/* Transparency Commitment */}
      <section id="transparency" className="bg-slate-50 border-t border-slate-200 py-16">
        <div className="max-w-6xl mx-auto px-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-blue-700 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Honest &amp; Evidence-Based</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
              Estimates, never fake guarantees
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              StudyMate AI clearly labels verified previous-year patterns, lecturer emphasis, and
              AI-generated estimates. When college-specific papers are missing, we lower the confidence
              label and tell you directly instead of inventing exam trends.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('signup')}
            className="px-6 py-3 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Create Student Account
          </button>
        </div>
      </section>

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-2.5">
            <span className="inline-flex rounded-[26%] shadow-[0_2px_8px_rgba(29,78,216,0.2)]">
              <BrandIcon size={24} />
            </span>
            <span>StudyMate AI · Smart Exam Preparation Assistant</span>
          </span>
          <div className="flex items-center gap-5">
            <PWAInstallButton compact />
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-slate-800 cursor-pointer">
              Login
            </button>
            <button type="button" onClick={() => onNavigate('signup')} className="hover:text-slate-800 cursor-pointer">
              Sign Up
            </button>
            <button type="button" onClick={onEnterDemo} className="hover:text-slate-800 cursor-pointer">
              Sample Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
