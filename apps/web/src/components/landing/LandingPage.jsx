import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Brain, Film, Mic, Play, Zap } from 'lucide-react';
import { DEMO_PERFORMANCES } from '../../lib/demos.js';

const FEATURES = [
  {
    icon: Mic,
    label: 'Speech Transcription',
    desc: 'Groq Whisper Large v3 converts live mic recordings or audio files across 7 languages with FFmpeg normalization.',
    color: '#a855f7',
  },
  {
    icon: Brain,
    label: 'Emotion & Subtext Director',
    desc: 'Single-call structured LLM director fuses transcript phrasing with measured acoustic prosody to extract VAD vectors and subtext.',
    color: '#6366f1',
  },
  {
    icon: Film,
    label: '3D Avatar Lip-Sync',
    desc: 'Bundled TalkingHead 3D avatar reacts with moods, gestures, and timestamp-synced visemes — plus a 2D SVG fallback.',
    color: '#8b5cf6',
  },
  {
    icon: Zap,
    label: 'Binary Streaming TTS',
    desc: 'Cartesia cloud SSE streams low-latency audio by default, with optional XTTS v2 voice cloning behind a hardened worker.',
    color: '#34d399',
  },
];

export default function LandingPage({ onEnter, onSelectDemo }) {
  const [activeFeature, setActiveFeature] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature((prev) => (prev + 1) % FEATURES.length);
    }, 3200);
    return () => clearInterval(interval);
  }, []);

  const stagger = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.08 } },
  };
  const up = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 80, damping: 18 } },
  };

  return (
    <motion.main
      variants={stagger}
      initial="hidden"
      animate="show"
      exit={{ opacity: 0, y: -12, transition: { duration: 0.25 } }}
      className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-10 lg:py-16 flex flex-col lg:flex-row items-center justify-between gap-12 z-10"
    >
      {/* Left: Hero Copy */}
      <div className="flex-1 max-w-2xl">
        <motion.div variants={up} className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 mb-6">
          <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-purple-200">
            Real-Time Voice Direction Engine
          </span>
        </motion.div>

        <motion.h1 variants={up} className="text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight leading-[0.95] text-white mb-5">
          AI<span className="bg-gradient-to-r from-purple-400 via-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">vora</span>
        </motion.h1>

        <motion.p variants={up} className="text-lg sm:text-xl text-gray-300 font-light leading-relaxed mb-3 max-w-xl">
          The world speaks in subtext.{' '}
          <span className="text-white font-medium">AIvora hears what the words leave out.</span>
        </motion.p>

        <motion.p variants={up} className="text-sm text-gray-400 mb-8 max-w-lg leading-relaxed">
          Speak or upload a clip. AIvora transcribes it, maps Valence–Arousal–Dominance shifts,
          rewrites your dialogue with expressive direction, and performs it on a live 3D avatar.
        </motion.p>

        {/* Feature Ticker */}
        <motion.div variants={up} className="mb-8 max-w-lg glass-panel rounded-2xl p-5 min-h-[104px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeFeature}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="flex items-start gap-3.5"
            >
              {React.createElement(FEATURES[activeFeature].icon, {
                className: 'w-5 h-5 mt-0.5 shrink-0',
                style: { color: FEATURES[activeFeature].color },
              })}
              <div>
                <p className="text-sm font-bold text-white mb-1">{FEATURES[activeFeature].label}</p>
                <p className="text-xs text-gray-400 leading-relaxed">{FEATURES[activeFeature].desc}</p>
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="flex gap-1.5 mt-4" role="tablist" aria-label="Pipeline features">
            {FEATURES.map((f, i) => (
              <button
                key={f.label}
                type="button"
                role="tab"
                aria-selected={i === activeFeature}
                aria-label={f.label}
                onClick={() => setActiveFeature(i)}
                className="h-1 rounded-full transition-all duration-300"
                style={{
                  width: i === activeFeature ? 28 : 10,
                  background: i === activeFeature ? '#a855f7' : 'rgba(255,255,255,0.18)',
                }}
              />
            ))}
          </div>
        </motion.div>

        {/* CTAs */}
        <motion.div variants={up} className="flex flex-wrap items-center gap-3.5">
          <button
            type="button"
            onClick={onEnter}
            className="px-7 py-3.5 rounded-2xl font-bold uppercase tracking-widest text-xs text-white flex items-center gap-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-[0_0_32px_rgba(139,92,246,0.35)] transition"
          >
            <Mic className="w-4 h-4" />
            Open Studio
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onSelectDemo(DEMO_PERFORMANCES[0])}
            className="px-6 py-3.5 rounded-2xl border border-white/15 bg-white/5 hover:border-purple-400/50 hover:bg-purple-500/10 text-gray-200 font-semibold text-xs uppercase tracking-widest flex items-center gap-2 transition"
          >
            <Play className="w-3.5 h-3.5 text-purple-300" />
            Try Interactive Demo
          </button>
        </motion.div>

        {/* Honest Metrics */}
        <motion.div variants={up} className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-10 pt-8 border-t border-white/10">
          {[
            { val: '12', label: 'Emotion Labels' },
            { val: '3D', label: 'VAD Vector Space' },
            { val: '3', label: 'Pipeline Stages' },
            { val: '7', label: 'Language Modes' },
          ].map(({ val, label }) => (
            <div key={label}>
              <div className="text-2xl font-black text-purple-300 leading-none mb-1">{val}</div>
              <div className="text-[11px] text-gray-400 uppercase tracking-wider">{label}</div>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Right: Interactive Demo Preview Card */}
      <motion.div variants={up} className="w-full lg:w-[440px] shrink-0">
        <div className="glass-panel rounded-3xl p-6 relative overflow-hidden">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300 mb-4">
            Zero-Cost Interactive Demos
          </p>

          <div className="flex flex-col gap-3 mb-6">
            {DEMO_PERFORMANCES.map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => onSelectDemo(demo)}
                className="w-full text-left rounded-2xl p-4 border border-white/10 bg-black/35 hover:bg-purple-500/10 hover:border-purple-400/40 transition group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-bold text-white group-hover:text-purple-200 transition">
                    {demo.label}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-purple-300">
                    {demo.tag}
                  </span>
                </div>
                <p className="text-xs text-gray-400 line-clamp-2 italic">“{demo.transcript}”</p>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-gray-400">
            <span>STT → Single-Call Director → TTS</span>
            <span className="text-emerald-300 font-semibold">Cloud + Optional XTTS</span>
          </div>
        </div>
      </motion.div>
    </motion.main>
  );
}
