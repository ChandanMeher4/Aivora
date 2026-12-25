import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MOOD_MAP, STAGE_DIRECTION_GESTURES } from '@aivora/shared/emotions';
import { DEFAULT_VOICE_ID } from '@aivora/shared/voices';
import { TURNSTILE_SITE_KEY } from './config/env.js';
import { useAivoraSocket } from './hooks/useAivoraSocket.js';
import { useAudioRecorder } from './hooks/useAudioRecorder.js';
import { getDemoPath, useAppRoute } from './hooks/useAppRoute.js';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts.js';
import {
  analyzeAudioBlob,
  computePeaksFromSamples,
  isSupportedAudioFile,
} from './lib/audio.js';
import { buildLipSyncTimeline } from './lib/lipSync.js';
import Header from './components/layout/Header.jsx';
import Footer from './components/layout/Footer.jsx';
import LandingPage from './components/landing/LandingPage.jsx';
import SourcePanel from './components/studio/SourcePanel.jsx';
import PerformanceStage from './components/studio/PerformanceStage.jsx';
import TurnstileWidget from './components/studio/TurnstileWidget.jsx';
import ConsentModal from './components/studio/ConsentModal.jsx';
import ErrorBanner from './components/studio/ErrorBanner.jsx';
import ScriptComparison from './components/script/ScriptComparison.jsx';
import EmotionDashboard from './components/analytics/EmotionDashboard.jsx';

export default function App() {
  const { route, navigate } = useAppRoute();

  const [avatarMode, setAvatarMode] = useState('3d');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [language, setLanguage] = useState('auto');
  const [voiceId, setVoiceId] = useState(DEFAULT_VOICE_ID);
  const [useVoiceClone, setUseVoiceClone] = useState(false);
  const [consentGranted, setConsentGranted] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);

  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState(null);
  const [originalAudioUrl, setOriginalAudioUrl] = useState(null);
  const [originalPeaks, setOriginalPeaks] = useState([]);
  const [originalDurationSec, setOriginalDurationSec] = useState(0);
  const [uploadedFileMeta, setUploadedFileMeta] = useState(null);

  const [enhancedAudioUrl, setEnhancedAudioUrl] = useState(null);
  const [enhancedPeaks, setEnhancedPeaks] = useState([]);
  const [enhancedDurationSec, setEnhancedDurationSec] = useState(0);
  const [enhancedTimestamps, setEnhancedTimestamps] = useState(null);
  const [demoVoiceName, setDemoVoiceName] = useState('');
  const [playbackTime, setPlaybackTime] = useState(0);
  const [liveAmplitude, setLiveAmplitude] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  const [takes, setTakes] = useState([]);
  const [takeCount, setTakeCount] = useState(0);
  const [activeTakeId, setActiveTakeId] = useState(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const avatarRef = useRef(null);
  const enhancedAudioRef = useRef(null);
  const resultRef = useRef(null);
  const transcriptRef = useRef('');
  const origAudioDraftRef = useRef({ url: null, peaks: [], durationSec: 0, meta: null });
  const blobUrlsRef = useRef(new Set());
  const takeCounterRef = useRef(0);
  const loadedDemoPathRef = useRef(null);
  const autoPlayPendingRef = useRef(false);

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const registerBlobUrl = useCallback((blob) => {
    const url = URL.createObjectURL(blob);
    blobUrlsRef.current.add(url);
    return url;
  }, []);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const lipSyncData = useMemo(() => {
    if (!result?.enhanced_text || enhancedDurationSec <= 0) return null;
    return {
      text: result.enhanced_text,
      durationSec: enhancedDurationSec,
      timestamps: enhancedTimestamps,
    };
  }, [result, enhancedDurationSec, enhancedTimestamps]);

  // Single 60fps rAF sync loop driven directly by the <audio> element's currentTime:
  // reads avatarRef.current dynamically so mid-playback 2D <-> 3D switches pick up immediately.
  useEffect(() => {
    if (!isAudioPlaying) {
      avatarRef.current?.syncAtTime?.(0, false, 0);
      return undefined;
    }

    avatarRef.current?.speakWithHandsOnce?.();
    let rafId = 0;

    const sampleNormalizedAmplitude = (timeSec) => {
      if (!enhancedPeaks.length || enhancedDurationSec <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, timeSec / enhancedDurationSec));
      const fIdx = ratio * (enhancedPeaks.length - 1);
      const lo = Math.floor(fIdx);
      const hi = Math.min(enhancedPeaks.length - 1, lo + 1);
      const frac = fIdx - lo;
      const raw = enhancedPeaks[lo] * (1 - frac) + enhancedPeaks[hi] * frac;
      // Peaks floor at 0.08 during silence; remap to [0, 1] with mild curve so whispers stay expressive
      const norm = Math.max(0, Math.min(1, (raw - 0.08) / 0.92));
      return norm > 0.01 ? Math.pow(norm, 0.72) : 0;
    };

    const tick = () => {
      const el = enhancedAudioRef.current;
      const activeAvatar = avatarRef.current;
      if (el && !el.paused && !el.ended) {
        const t = el.currentTime;
        const amp = sampleNormalizedAmplitude(t);
        setPlaybackTime(t);
        setLiveAmplitude(amp);
        activeAvatar?.syncAtTime?.(t, true, amp);
        rafId = requestAnimationFrame(tick);
      } else {
        setLiveAmplitude(0);
        activeAvatar?.syncAtTime?.(0, false, 0);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isAudioPlaying, enhancedPeaks, enhancedDurationSec]);

  // Auto-play newly synthesized live recording via the unified <audio> element
  useEffect(() => {
    if (!enhancedAudioUrl || !autoPlayPendingRef.current) return;
    autoPlayPendingRef.current = false;
    const el = enhancedAudioRef.current;
    if (el) {
      el.currentTime = 0;
      el.play().catch(() => {});
    }
  }, [enhancedAudioUrl]);

  const applyDirectorMoodAndGestures = useCallback((data) => {
    const mood = MOOD_MAP[data?.overall_emotion] || 'neutral';
    avatarRef.current?.setMood(mood);

    if (Array.isArray(data?.stage_directions)) {
      data.stage_directions.forEach((dir) => {
        const gesture = STAGE_DIRECTION_GESTURES[dir.toLowerCase()];
        if (gesture) avatarRef.current?.playGesture(gesture);
      });
    }
  }, []);

  const handleDirectorResult = useCallback(
    (data) => {
      setResult(data);
      applyDirectorMoodAndGestures(data);
    },
    [applyDirectorMoodAndGestures],
  );

  const handleAudioReady = useCallback(
    ({ float32, sampleRate, wavBlob, timestamps }) => {
      const wavUrl = registerBlobUrl(wavBlob);
      const peaks = computePeaksFromSamples(float32, 76);
      const durationSec = float32.length / sampleRate;

      autoPlayPendingRef.current = true;
      setDemoVoiceName('');
      setEnhancedAudioUrl(wavUrl);
      setEnhancedPeaks(peaks);
      setEnhancedDurationSec(durationSec);
      setEnhancedTimestamps(timestamps || null);
      setPlaybackTime(0);
      setLiveAmplitude(0);

      const currentResult = resultRef.current;
      const draft = origAudioDraftRef.current;
      takeCounterRef.current += 1;
      const nextNum = takeCounterRef.current;
      setTakeCount(nextNum);
      const id = `take-${nextNum}`;
      const label = `Take ${String(nextNum).padStart(2, '0')}`;

      const newTake = {
        id,
        label,
        transcript: transcriptRef.current,
        result: currentResult,
        originalAudioUrl: draft.url,
        originalPeaks: draft.peaks,
        originalDurationSec: draft.durationSec,
        uploadedFileMeta: draft.meta,
        enhancedAudioUrl: wavUrl,
        enhancedPeaks: peaks,
        enhancedDurationSec: durationSec,
        timestamps: timestamps || null,
      };

      setTakes((prev) => [newTake, ...prev].slice(0, 8));
      setActiveTakeId(id);
    },
    [registerBlobUrl],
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
    async (blobOrFile, isFileUpload = false) => {
      avatarRef.current?.stopSpeaking?.();
      if (enhancedAudioRef.current) {
        enhancedAudioRef.current.pause();
      }
      setIsAudioPlaying(false);
      setLiveAmplitude(0);
      setErrorMsg('');

      const maxBytes = socket.capabilities.maxAudioBytes || 10 * 1024 * 1024;
      const maxSeconds = socket.capabilities.maxAudioSeconds || 60;

      if (isFileUpload && !isSupportedAudioFile(blobOrFile)) {
        setErrorMsg('Unsupported file format. Please choose WAV, MP3, WebM, M4A, OGG, or FLAC.');
        return;
      }
      if (blobOrFile.size < 512) {
        setErrorMsg('Recording is too short. Please speak for at least a second and try again.');
        return;
      }
      if (blobOrFile.size > maxBytes) {
        setErrorMsg(
          `Audio exceeds the ${Math.round(maxBytes / (1024 * 1024))} MiB limit. Please trim or compress the file.`,
        );
        return;
      }

      const analyzed = await analyzeAudioBlob(blobOrFile, 64);
      if (analyzed.durationSec > maxSeconds) {
        setErrorMsg(`Audio is ${Math.round(analyzed.durationSec)}s long. Maximum allowed is ${maxSeconds} seconds.`);
        return;
      }

      const origUrl = registerBlobUrl(blobOrFile);
      const fileMeta = isFileUpload
        ? { name: blobOrFile.name || 'uploaded-audio', size: blobOrFile.size }
        : null;

      origAudioDraftRef.current = {
        url: origUrl,
        peaks: analyzed.peaks,
        durationSec: analyzed.durationSec,
        meta: fileMeta,
      };

      setTranscript('');
      setResult(null);
      setActiveTakeId(null);
      setOriginalAudioUrl(origUrl);
      setOriginalPeaks(analyzed.peaks);
      setOriginalDurationSec(analyzed.durationSec);
      setUploadedFileMeta(fileMeta);
      setDemoVoiceName('');
      setEnhancedAudioUrl(null);
      setEnhancedPeaks([]);
      setEnhancedDurationSec(0);
      setEnhancedTimestamps(null);
      setPlaybackTime(0);

      await avatarRef.current?.resumeAudioContext?.();
      await socket.sendAudio(blobOrFile, {
        useVoiceClone: useVoiceClone && socket.capabilities.voiceCloneAvailable,
        language,
        voiceId,
        consentGranted,
        prosody: analyzed.prosody,
      });
    },
    [consentGranted, language, registerBlobUrl, socket, useVoiceClone, voiceId],
  );

  const recorder = useAudioRecorder({
    maxSeconds: socket.capabilities.maxAudioSeconds || 60,
    onComplete: (blob) => submitAudio(blob, false),
    onError: setErrorMsg,
  });

  const handleToggleRecord = useCallback(async () => {
    if (recorder.isRecording) {
      recorder.stop();
    } else {
      await avatarRef.current?.resumeAudioContext?.();
      await recorder.start();
    }
  }, [recorder]);

  const handleClearCurrent = useCallback(() => {
    avatarRef.current?.stopSpeaking?.();
    if (enhancedAudioRef.current) {
      enhancedAudioRef.current.pause();
      enhancedAudioRef.current.currentTime = 0;
    }
    setIsAudioPlaying(false);
    setLiveAmplitude(0);
    setTranscript('');
    setResult(null);
    setActiveTakeId(null);
    setOriginalAudioUrl(null);
    setOriginalPeaks([]);
    setOriginalDurationSec(0);
    setUploadedFileMeta(null);
    setDemoVoiceName('');
    setEnhancedAudioUrl(null);
    setEnhancedPeaks([]);
    setEnhancedDurationSec(0);
    setEnhancedTimestamps(null);
    setPlaybackTime(0);
    setErrorMsg('');
    if (route.path.startsWith('/demo/')) {
      navigate('/studio');
    }
  }, [navigate, route.path]);

  const handleSelectDemo = useCallback(
    (demo, pushUrl = true) => {
      avatarRef.current?.stopSpeaking?.();
      if (enhancedAudioRef.current) {
        enhancedAudioRef.current.pause();
        enhancedAudioRef.current.currentTime = 0;
      }
      setIsAudioPlaying(false);
      setLiveAmplitude(0);
      setErrorMsg('');
      setActiveTakeId(null);
      setOriginalAudioUrl(null);
      setOriginalPeaks([]);
      setOriginalDurationSec(0);
      setUploadedFileMeta(null);
      setDemoVoiceName(demo.audio?.voiceName || '');
      setEnhancedAudioUrl(demo.audio?.url || null);
      setEnhancedPeaks(demo.audio?.peaks || []);
      setEnhancedDurationSec(demo.audio?.durationSec || 0);
      setEnhancedTimestamps(demo.audio?.timestamps || null);
      setPlaybackTime(0);

      setTranscript(demo.transcript);
      setResult(demo.result);
      applyDirectorMoodAndGestures(demo.result);

      if (pushUrl) {
        const path = getDemoPath(demo.id);
        loadedDemoPathRef.current = path;
        navigate(path);
      }
    },
    [applyDirectorMoodAndGestures, navigate],
  );

  // Sync URL demo route -> Studio state (handles direct links & back/forward)
  useEffect(() => {
    if (route.view !== 'studio') {
      loadedDemoPathRef.current = null;
      return;
    }
    if (route.demo && loadedDemoPathRef.current !== route.path) {
      loadedDemoPathRef.current = route.path;
      handleSelectDemo(route.demo, false);
    }
  }, [route, handleSelectDemo]);

  const handleSelectTake = useCallback(
    (take) => {
      avatarRef.current?.stopSpeaking?.();
      if (enhancedAudioRef.current) {
        enhancedAudioRef.current.pause();
        enhancedAudioRef.current.currentTime = 0;
      }
      setIsAudioPlaying(false);
      setLiveAmplitude(0);
      setActiveTakeId(take.id);
      setTranscript(take.transcript);
      setResult(take.result);
      setOriginalAudioUrl(take.originalAudioUrl);
      setOriginalPeaks(take.originalPeaks);
      setOriginalDurationSec(take.originalDurationSec);
      setUploadedFileMeta(take.uploadedFileMeta);
      setDemoVoiceName('');
      setEnhancedAudioUrl(take.enhancedAudioUrl);
      setEnhancedPeaks(take.enhancedPeaks);
      setEnhancedDurationSec(take.enhancedDurationSec);
      setEnhancedTimestamps(take.timestamps || null);
      setPlaybackTime(0);
      applyDirectorMoodAndGestures(take.result);
    },
    [applyDirectorMoodAndGestures],
  );

  const handleReplayAvatar = useCallback(async () => {
    const el = enhancedAudioRef.current;
    if (!el || !enhancedAudioUrl || !result) return;
    applyDirectorMoodAndGestures(result);
    el.currentTime = 0;
    setPlaybackTime(0);
    await el.play().catch(() => {});
  }, [applyDirectorMoodAndGestures, enhancedAudioUrl, result]);

  const handleToggleVoiceClone = useCallback(() => {
    if (!socket.capabilities.voiceCloneAvailable) return;
    if (useVoiceClone) setUseVoiceClone(false);
    else if (consentGranted) setUseVoiceClone(true);
    else setConsentOpen(true);
  }, [consentGranted, socket.capabilities.voiceCloneAvailable, useVoiceClone]);

  const handleExportJson = useCallback(() => {
    if (!result || result.provider === 'demo') return;
    const payload = { transcript, ...result };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aivora_performance_report.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [result, transcript]);

  const handleAvatarReady = useCallback(() => {
    const cur = resultRef.current;
    if (cur) {
      applyDirectorMoodAndGestures(cur);
      if (cur.enhanced_text && enhancedDurationSec > 0) {
        avatarRef.current?.prepareLipSync?.(cur.enhanced_text, enhancedDurationSec, enhancedTimestamps);
      }
    }
  }, [applyDirectorMoodAndGestures, enhancedDurationSec, enhancedTimestamps]);

  const handleAvatarError = useCallback(() => {
    setAvatarMode('2d');
  }, []);

  const handlePlaybackTimeUpdate = useCallback((time) => {
    setPlaybackTime(time);
  }, []);

  useKeyboardShortcuts({
    enabled: route.view === 'studio' && !socket.loading,
    isFullscreen,
    modalOpen: consentOpen,
    canRecord: socket.isConnected || recorder.isRecording,
    canReplay: Boolean(enhancedAudioUrl && result),
    onToggleRecord: handleToggleRecord,
    onReplay: handleReplayAvatar,
    onExitFullscreen: () => setIsFullscreen(false),
    onCloseModal: () => setConsentOpen(false),
  });

  // Synchronized spoken-word index derived from real Cartesia timestamps (or weighted fallback)
  const activeWordIndex = useMemo(() => {
    if (!result || playbackTime <= 0 || enhancedDurationSec <= 0) {
      return -1;
    }
    const timeline = buildLipSyncTimeline(
      result.enhanced_text || '',
      enhancedDurationSec * 1000,
      enhancedTimestamps,
    );
    const ms = playbackTime * 1000;
    for (let i = 0; i < timeline.wtimes.length; i++) {
      const start = timeline.wtimes[i];
      const end = start + (timeline.wdurations[i] || 180);
      if (ms >= start && ms <= end + 40) return i;
    }
    return -1;
  }, [enhancedDurationSec, enhancedTimestamps, playbackTime, result]);

  const isDemo = result?.provider === 'demo';
  const currentEmotion = result?.overall_emotion || '';
  const requiresVerification = socket.capabilities.requiresTicket && !socket.isConnected;
  const connectionState = socket.isConnected
    ? 'connected'
    : requiresVerification
    ? 'verification'
    : 'demo';

  const activeTakeLabel = activeTakeId
    ? `STUDIO / ${(takes.find((t) => t.id === activeTakeId)?.label || 'TAKE').toUpperCase()}`
    : isDemo
    ? 'STUDIO / DEMO'
    : `STUDIO / TAKE ${String(takeCount + 1).padStart(2, '0')}`;

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-ivory)' }}>
      <Header
        view={route.view}
        takeLabel={activeTakeLabel}
        connectionState={connectionState}
        isFullscreen={isFullscreen}
        onGoHome={() => {
          avatarRef.current?.stopSpeaking?.();
          setIsAudioPlaying(false);
          setLiveAmplitude(0);
          setIsFullscreen(false);
          navigate('/');
        }}
        onGoStudio={() => navigate('/studio')}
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

      {route.view === 'landing' ? (
        <main className="flex-1">
          <LandingPage onNavigate={navigate} />
        </main>
      ) : (
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8 flex flex-col gap-7 sm:gap-8">
          {!isFullscreen && <ErrorBanner message={errorMsg} onDismiss={() => setErrorMsg('')} />}

          {/* Turnstile verification only inside Studio when API requires tickets */}
          {!isFullscreen && requiresVerification && (
            TURNSTILE_SITE_KEY ? (
              <TurnstileWidget
                siteKey={TURNSTILE_SITE_KEY}
                resetKey={turnstileResetKey}
                onVerify={setTurnstileToken}
                onExpire={handleVerificationExpired}
                onError={setErrorMsg}
              />
            ) : (
              <div
                className="rounded-[6px] border px-4 py-3 text-[12.5px]"
                style={{
                  borderColor: 'rgba(140, 108, 57, 0.35)',
                  backgroundColor: 'rgba(140, 108, 57, 0.08)',
                  color: 'var(--state-notice)',
                }}
              >
                Live API requires Cloudflare Turnstile verification, but <code>VITE_TURNSTILE_SITE_KEY</code> is not configured on this frontend.
              </div>
            )
          )}

          {/* Session Take History Reel (appears once user records >= 2 takes) */}
          {!isFullscreen && takes.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--divider)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="meta-label mr-1">Session reel</span>
                {takes.map((t) => {
                  const active = t.id === activeTakeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTake(t)}
                      aria-pressed={active}
                      className={`h-[30px] px-3 rounded-[5px] font-mono-tech text-[11px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--ink)] text-[var(--surface-paper)] border-[var(--ink)]'
                          : 'bg-[var(--surface-paper)] text-[var(--ink-secondary)] border-[var(--divider)] hover:border-[var(--divider-strong)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                Stored in this browser session only
              </span>
            </div>
          )}

          {/* Main Workspace Grid: 340px Source Panel + Dominant Dark Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 lg:gap-8 items-start">
            {!isFullscreen && (
              <SourcePanel
                isConnected={socket.isConnected}
                requiresVerification={requiresVerification}
                isRecording={recorder.isRecording}
                elapsedSec={recorder.elapsedSec}
                maxSeconds={socket.capabilities.maxAudioSeconds || 60}
                maxBytes={socket.capabilities.maxAudioBytes || 10 * 1024 * 1024}
                audioLevel={recorder.audioLevel}
                loading={socket.loading}
                transcript={transcript}
                originalEmotion={currentEmotion}
                originalAudioUrl={originalAudioUrl}
                originalPeaks={originalPeaks}
                originalDurationSec={originalDurationSec}
                uploadedFileMeta={uploadedFileMeta}
                language={language}
                languages={socket.capabilities.languages}
                onLanguageChange={setLanguage}
                voiceId={voiceId}
                voices={socket.capabilities.voices}
                onVoiceChange={setVoiceId}
                useVoiceClone={useVoiceClone}
                onToggleRecord={handleToggleRecord}
                onFileSelect={(file) => submitAudio(file, true)}
                onClearFile={handleClearCurrent}
                onCancel={socket.cancelJob}
                onSelectDemo={(demo) => handleSelectDemo(demo, true)}
                isDemo={isDemo}
              />
            )}

            <PerformanceStage
              avatarRef={avatarRef}
              avatarMode={avatarMode}
              onToggleAvatarMode={setAvatarMode}
              voiceCloneAvailable={socket.capabilities.voiceCloneAvailable}
              useVoiceClone={useVoiceClone}
              onToggleVoiceClone={handleToggleVoiceClone}
              hasResult={Boolean(result)}
              isDemo={isDemo}
              loading={socket.loading}
              loadingStage={socket.loadingStage}
              currentEmotion={currentEmotion || 'neutral'}
              activeVad={result?.enhanced_vad || result?.original_vad}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((f) => !f)}
              onAvatarReady={handleAvatarReady}
              onAvatarError={handleAvatarError}
              onExportJson={handleExportJson}
              enhancedAudioUrl={enhancedAudioUrl}
              enhancedPeaks={enhancedPeaks}
              enhancedDurationSec={enhancedDurationSec}
              enhancedAudioRef={enhancedAudioRef}
              playbackTime={playbackTime}
              isPlaying={isAudioPlaying}
              liveAmplitude={liveAmplitude}
              onPlaybackTimeUpdate={handlePlaybackTimeUpdate}
              onPlaybackStateChange={setIsAudioPlaying}
              onReplayAvatar={handleReplayAvatar}
              lipSyncData={lipSyncData}
              demoVoiceName={demoVoiceName}
            />
          </div>

          {/* Signature Artifact: Full-Width Directed Script Immediately Beneath Stage */}
          {!isFullscreen && result && !socket.loading && (
            <ScriptComparison
              originalText={transcript}
              directedText={result.enhanced_text}
              subtextDetected={Boolean(result.subtext_detected)}
              subtextReason={result.subtext_reason}
              activeWordIndex={activeWordIndex}
            />
          )}

          {/* Emotional Movement, Director Report & Phrase Segments */}
          {!isFullscreen && result && !socket.loading && (
            <EmotionDashboard result={result} />
          )}

          {/* Quiet Keyboard Hint Line */}
          {!isFullscreen && (
            <div className="pt-4 border-t border-[var(--divider)] flex flex-wrap items-center justify-between gap-3 font-mono-tech text-[10.5px] text-[var(--ink-muted)]">
              <span>Shortcuts: Space (record / stop) · R (replay performance) · Esc (exit fullscreen)</span>
              <span>AIvora Studio · {isDemo ? 'Interactive demo' : 'Live workspace'}</span>
            </div>
          )}
        </main>
      )}

      {route.view === 'studio' && !isFullscreen && (
        <Footer onGoStudio={() => navigate('/studio')} />
      )}
    </div>
  );
}
