import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Download,
  FileAudio,
  Maximize,
  Minimize,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { MOOD_MAP, STAGE_DIRECTION_GESTURES } from '@aivora/shared/emotions';
import { DEFAULT_VOICE_ID } from '@aivora/shared/voices';
import { TURNSTILE_SITE_KEY } from './config/env.js';
import { useAivoraSocket } from './hooks/useAivoraSocket.js';
import { useAudioRecorder } from './hooks/useAudioRecorder.js';
import { extractProsodyHints } from './lib/audio.js';
import { DEMO_PERFORMANCES } from './lib/demos.js';
import AmbientBackdrop from './components/layout/AmbientBackdrop.jsx';
import Header from './components/layout/Header.jsx';
import LandingPage from './components/landing/LandingPage.jsx';
import FallbackFace from './components/avatar/FallbackFace.jsx';
import AvatarErrorBoundary from './components/avatar/AvatarErrorBoundary.jsx';
import EmotionBars from './components/analytics/EmotionBars.jsx';
import SegmentComparison from './components/analytics/SegmentComparison.jsx';
import AnalysisReport from './components/analytics/AnalysisReport.jsx';
import ControlDock from './components/studio/ControlDock.jsx';
import ConsentModal from './components/studio/ConsentModal.jsx';
import ErrorBanner from './components/studio/ErrorBanner.jsx';
import TurnstileWidget from './components/studio/TurnstileWidget.jsx';

// Lazy-load 3D avatar bundle so landing page loads fast
const CinemaAvatar = lazy(() => import('./components/avatar/CinemaAvatar.jsx'));

export default function App() {
  const [hasEntered, setHasEntered] = useState(false);
  const [avatarMode, setAvatarMode] = useState('3d'); // '3d' | '2d'
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [language, setLanguage] = useState('auto');
  const [voiceId, setVoiceId] = useState(DEFAULT_VOICE_ID);
  const [useVoiceClone, setUseVoiceClone] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);

  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState(null);
  const [originalAudioUrl, setOriginalAudioUrl] = useState(null);
  const [enhancedAudioUrl, setEnhancedAudioUrl] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const avatarRef = useRef(null);
  const latestAudioRef = useRef(null); // { float32, sampleRate, timestamps }
  const resultRef = useRef(null);
  const origUrlRef = useRef(null);
  const enhUrlRef = useRef(null);

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  // Revoke Blob URLs cleanly on replace/unmount
  const replaceOriginalUrl = useCallback((blob) => {
    if (origUrlRef.current) URL.revokeObjectURL(origUrlRef.current);
    const next = blob ? URL.createObjectURL(blob) : null;
    origUrlRef.current = next;
    setOriginalAudioUrl(next);
  }, []);

  const replaceEnhancedUrl = useCallback((blob) => {
    if (enhUrlRef.current) URL.revokeObjectURL(enhUrlRef.current);
    const next = blob ? URL.createObjectURL(blob) : null;
    enhUrlRef.current = next;
    setEnhancedAudioUrl(next);
  }, []);

  useEffect(() => {
    return () => {
      if (origUrlRef.current) URL.revokeObjectURL(origUrlRef.current);
      if (enhUrlRef.current) URL.revokeObjectURL(enhUrlRef.current);
    };
  }, []);

  // Escape exits fullscreen
  useEffect(() => {
    if (!isFullscreen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const handleDirectorResult = useCallback((data) => {
    setResult(data);
    const mood = MOOD_MAP[data.overall_emotion] || 'neutral';
    avatarRef.current?.setMood(mood);

    if (Array.isArray(data.stage_directions)) {
      data.stage_directions.forEach((dir) => {
        const gesture = STAGE_DIRECTION_GESTURES[dir.toLowerCase()];
        if (gesture) avatarRef.current?.playGesture(gesture);
      });
    }
  }, []);

  const handleAudioReady = useCallback(
    ({ float32, sampleRate, wavBlob, timestamps }) => {
      latestAudioRef.current = { float32, sampleRate, timestamps };
      replaceEnhancedUrl(wavBlob);

      const current = resultRef.current;
      const mood = MOOD_MAP[current?.overall_emotion] || 'neutral';
      const script = current?.enhanced_text || '';
      avatarRef.current?.speakFloat32?.(float32, sampleRate, script, mood, timestamps);
    },
    [replaceEnhancedUrl],
  );

  const handleVerificationExpired = useCallback(() => {
    setTurnstileToken('');
    setTurnstileResetKey((k) => k + 1);
  }, []);

  const socket = useAivoraSocket({
    onTranscript: setTranscript,
    onDirectorResult: handleDirectorResult,
    onAudioReady: handleAudioReady,
    onError: setErrorMsg,
    turnstileToken,
    onVerificationExpired: handleVerificationExpired,
  });

  const submitAudio = useCallback(
    async (blob) => {
      setErrorMsg('');
      setTranscript('');
      setResult(null);
      latestAudioRef.current = null;
      replaceEnhancedUrl(null);
      replaceOriginalUrl(blob);

      if (blob.size > socket.capabilities.maxAudioBytes) {
        setErrorMsg(
          `Audio file is too large. Max size is ${Math.round(socket.capabilities.maxAudioBytes / (1024 * 1024))} MB.`,
        );
        return;
      }

      await avatarRef.current?.resumeAudioContext?.();
      const prosody = await extractProsodyHints(blob);
      await socket.sendAudio(blob, {
        useVoiceClone: useVoiceClone && socket.capabilities.voiceCloneAvailable,
        language,
        voiceId,
        consentGranted,
        prosody,
      });
    },
    [consentGranted, language, replaceEnhancedUrl, replaceOriginalUrl, socket, useVoiceClone, voiceId],
  );

  const recorder = useAudioRecorder({
    maxSeconds: socket.capabilities.maxAudioSeconds || 60,
    onComplete: submitAudio,
    onError: setErrorMsg,
  });

  const handleToggleRecord = async () => {
    if (recorder.isRecording) {
      recorder.stop();
    } else {
      await avatarRef.current?.resumeAudioContext?.();
      await recorder.start();
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await submitAudio(file);
  };

  const handleToggleVoiceClone = () => {
    if (!socket.capabilities.voiceCloneAvailable) {
      setErrorMsg('Local XTTS voice cloning worker is offline or disabled on this deployment.');
      return;
    }
    if (useVoiceClone) {
      setUseVoiceClone(false);
    } else if (consentGranted) {
      setUseVoiceClone(true);
    } else {
      setConsentOpen(true);
    }
  };

  const handleReplay = async () => {
    const audio = latestAudioRef.current;
    if (!audio || !result) return;
    const mood = MOOD_MAP[result.overall_emotion] || 'neutral';
    await avatarRef.current?.speakFloat32?.(
      audio.float32,
      audio.sampleRate,
      result.enhanced_text || '',
      mood,
      audio.timestamps,
    );
  };

  const handleExportJson = () => {
    if (!result) return;
    const payload = { transcript, ...result };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aivora_performance_report.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSelectDemo = (demo) => {
    setHasEntered(true);
    setErrorMsg('');
    latestAudioRef.current = null;
    replaceOriginalUrl(null);
    replaceEnhancedUrl(null);
    setTranscript(demo.transcript);
    handleDirectorResult(demo.result);

    // Optional lightweight browser speech preview for zero-cost demos
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const spoken = demo.result.enhanced_text.replace(/\[[^\]]*\]/g, '').trim();
      const utterance = new SpeechSynthesisUtterance(spoken);
      utterance.rate = demo.result.overall_emotion === 'sad' ? 0.85 : 0.98;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleAvatarError = useCallback(() => {
    setAvatarMode('2d');
  }, []);

  const currentEmotion = result?.overall_emotion || 'neutral';

  return (
    <div className="min-h-screen flex flex-col text-slate-100 relative">
      <AmbientBackdrop emotion={currentEmotion} isRecording={recorder.isRecording} />

      <Header
        showBack={hasEntered}
        onBack={() => {
          setIsFullscreen(false);
          setHasEntered(false);
        }}
        isConnected={socket.isConnected}
        isFullscreen={isFullscreen}
      />

      <ConsentModal
        open={consentOpen}
        onCancel={() => setConsentOpen(false)}
        onAccept={() => {
          setConsentGranted(true);
          setUseVoiceClone(true);
          setConsentOpen(false);
        }}
      />

      <AnimatePresence mode="wait">
        {!hasEntered ? (
          <LandingPage
            key="landing"
            onEnter={() => setHasEntered(true)}
            onSelectDemo={handleSelectDemo}
          />
        ) : (
          <motion.main
            key="studio"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 pb-16 flex flex-col gap-6 z-10 flex-1"
          >
            <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />

            {/* Subtext Contradiction Banner */}
            <AnimatePresence>
              {result?.subtext_detected && !socket.loading && !isFullscreen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="mx-auto max-w-3xl w-full bg-amber-950/50 border border-amber-500/35 text-amber-100 px-5 py-3 rounded-2xl flex items-start gap-3 backdrop-blur-md"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Subtext Detected — Tone Contradicts Literal Words
                    </p>
                    {result.subtext_reason && (
                      <p className="text-xs text-amber-100/80 mt-0.5 leading-relaxed">{result.subtext_reason}</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Studio Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Sidebar: Source & Transcript */}
              {!isFullscreen && (
                <aside className="lg:col-span-3 glass-panel rounded-3xl p-5 flex flex-col gap-5">
                  <div className="flex items-center justify-between pb-3 border-b border-white/10">
                    <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-300">
                      Acoustic Source
                    </h2>
                    <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-purple-300">
                      {currentEmotion}
                    </span>
                  </div>

                  <div className="glass-panel-inner rounded-2xl h-44 flex items-center justify-center">
                    <FallbackFace
                      vad={result?.original_vad}
                      emotion={currentEmotion}
                      loading={socket.loading}
                      size={140}
                    />
                  </div>

                  <div className="glass-panel-inner rounded-xl p-4 min-h-[5.5rem] border-l-2 border-l-purple-500/60">
                    {socket.loading && !transcript ? (
                      <div className="space-y-2.5">
                        <div className="skeleton-box h-3 w-full" />
                        <div className="skeleton-box h-3 w-3/4" />
                      </div>
                    ) : (
                      <p className="text-xs text-gray-300 leading-relaxed italic">
                        {transcript || 'Record your voice, upload a clip, or launch a demo below.'}
                      </p>
                    )}
                  </div>

                  {originalAudioUrl && (
                    <div className="glass-panel-inner rounded-xl px-3 py-2 flex items-center gap-2.5">
                      <FileAudio className="w-4 h-4 text-sky-400 shrink-0" />
                      <audio controls src={originalAudioUrl} className="w-full custom-audio-mini" />
                    </div>
                  )}

                  {/* Quick Demo Triggers */}
                  <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
                    <span className="text-[10px] uppercase tracking-[0.18em] text-gray-400 font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-purple-300" />
                      Sample Performances
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {DEMO_PERFORMANCES.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => handleSelectDemo(d)}
                          className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-white/5 hover:bg-purple-500/20 border border-white/10 hover:border-purple-400/40 text-gray-300 hover:text-white flex items-center gap-1 transition"
                        >
                          <Play className="w-2.5 h-2.5" />
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </aside>
              )}

              {/* Right Hero: 3D Avatar Stage */}
              <section
                className={`${
                  isFullscreen
                    ? 'fixed inset-0 z-50 bg-[#07070c]/95 backdrop-blur-xl p-4 flex flex-col'
                    : 'lg:col-span-9 glass-panel rounded-3xl p-5 flex flex-col min-h-[520px]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
                    <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-purple-200">
                      Performance Stage
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* 3D / 2D Toggle */}
                    <button
                      type="button"
                      onClick={() => setAvatarMode((m) => (m === '3d' ? '2d' : '3d'))}
                      className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-gray-300 hover:text-white transition"
                    >
                      {avatarMode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
                    </button>

                    {/* Accessible Voice Clone Switch */}
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        {socket.capabilities.voiceCloneAvailable ? 'XTTS Clone' : 'Cloud Voice'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={useVoiceClone}
                        aria-label="Toggle local XTTS voice cloning"
                        onClick={handleToggleVoiceClone}
                        disabled={!socket.capabilities.voiceCloneAvailable}
                        className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                          !socket.capabilities.voiceCloneAvailable
                            ? 'bg-white/5 border border-white/10 opacity-50 cursor-not-allowed'
                            : useVoiceClone
                            ? 'bg-purple-600 border border-purple-400'
                            : 'bg-black/60 border border-white/20'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                            useVoiceClone ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {result && !socket.loading && (
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3 h-3" />
                        Export JSON
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsFullscreen((f) => !f)}
                      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition"
                    >
                      {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Avatar Canvas Container */}
                <div className="relative flex-1 min-h-[360px] rounded-2xl overflow-hidden border border-white/5 bg-black/45">
                  {avatarMode === '3d' ? (
                    <AvatarErrorBoundary
                      vad={result?.enhanced_vad || result?.original_vad}
                      emotion={currentEmotion}
                      onCrash={handleAvatarError}
                    >
                      <Suspense
                        fallback={
                          <div className="w-full h-full flex items-center justify-center">
                            <FallbackFace vad={result?.enhanced_vad} emotion={currentEmotion} size={180} />
                          </div>
                        }
                      >
                        <CinemaAvatar ref={avatarRef} onLoadError={handleAvatarError} />
                      </Suspense>
                    </AvatarErrorBoundary>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <FallbackFace
                        vad={result?.enhanced_vad || result?.original_vad}
                        emotion={currentEmotion}
                        loading={socket.loading}
                        size={230}
                      />
                    </div>
                  )}

                  {/* Processing Overlay */}
                  <AnimatePresence>
                    {socket.loading && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-20 bg-black/65 backdrop-blur-md flex flex-col items-center justify-center gap-5 p-6 text-center"
                      >
                        <div className="relative w-20 h-20 flex items-center justify-center">
                          <div className="absolute inset-0 rounded-full border-4 border-purple-500/20" />
                          <div className="absolute inset-0 rounded-full border-4 border-t-purple-400 animate-spin" />
                          <Activity className="w-7 h-7 text-purple-300" />
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-200">
                            {socket.loadingStage}
                          </p>
                          <p className="text-[11px] text-gray-400 mt-1">Binary WebSocket stream active</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Output Audio Controls */}
                {enhancedAudioUrl && (
                  <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <audio controls src={enhancedAudioUrl} className="flex-1 min-w-[200px] custom-audio-mini" />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleReplay}
                        className="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/35 text-xs font-bold text-indigo-200 flex items-center gap-1.5 transition"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Replay
                      </button>
                      <a
                        href={enhancedAudioUrl}
                        download="aivora_enhanced_dialogue.wav"
                        className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        WAV
                      </a>
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Bot Verification (only shown when API enables Turnstile) */}
            {!isFullscreen && socket.capabilities.requiresTicket && !socket.isConnected && (
              TURNSTILE_SITE_KEY ? (
                <TurnstileWidget
                  siteKey={TURNSTILE_SITE_KEY}
                  resetKey={turnstileResetKey}
                  onVerify={setTurnstileToken}
                  onExpire={handleVerificationExpired}
                  onError={setErrorMsg}
                />
              ) : (
                <div className="glass-panel rounded-2xl p-4 max-w-md w-full mx-auto text-center text-xs text-amber-300 border border-amber-500/30">
                  Live API requires Cloudflare Turnstile verification, but <code>VITE_TURNSTILE_SITE_KEY</code> is not configured on this frontend.
                </div>
              )
            )}

            {/* Control Dock */}
            {!isFullscreen && (
              <ControlDock
                isConnected={socket.isConnected}
                requiresVerification={socket.capabilities.requiresTicket && !socket.isConnected}
                isRecording={recorder.isRecording}
                elapsedSec={recorder.elapsedSec}
                maxSeconds={socket.capabilities.maxAudioSeconds || 60}
                audioLevel={recorder.audioLevel}
                loading={socket.loading}
                language={language}
                languages={socket.capabilities.languages}
                onLanguageChange={setLanguage}
                voiceId={voiceId}
                voices={socket.capabilities.voices}
                onVoiceChange={setVoiceId}
                useVoiceClone={useVoiceClone}
                onToggleRecord={handleToggleRecord}
                onFileUpload={handleFileUpload}
                onCancel={socket.cancelJob}
              />
            )}

            {/* Analytics Report Dashboard */}
            <AnimatePresence>
              {result && !socket.loading && !isFullscreen && (
                <motion.section
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  aria-label="Emotion analytics report"
                  className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col gap-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                    <div className="flex items-center gap-2.5">
                      <Activity className="w-5 h-5 text-purple-400" />
                      <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-white">
                        Emotion Analytics Dashboard
                      </h3>
                    </div>
                    {result.provider === 'demo' && (
                      <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-200 font-bold">
                        Interactive Demo Data
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                    <EmotionBars
                      originalVad={result.original_vad}
                      enhancedVad={result.enhanced_vad}
                    />
                    <AnalysisReport
                      report={result.analysis_report}
                      enhancedText={result.enhanced_text}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <SegmentComparison
                      title="Original Speech Segments"
                      segments={result.original_segments}
                      isAI={false}
                    />
                    <SegmentComparison
                      title="AI Directed Delivery Segments"
                      segments={result.enhanced_segments}
                      isAI={true}
                    />
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </motion.main>
        )}
      </AnimatePresence>
    </div>
  );
}
