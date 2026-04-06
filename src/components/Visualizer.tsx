import { useState, useEffect, useRef, useCallback } from 'react';

const API_BASE = 'http://127.0.0.1:8000';

interface VisualizerProps {
  onTranscribed?: (text: string) => void;
}

export default function Visualizer({ onTranscribed }: VisualizerProps) {
  const [recording, setRecording]     = useState(false);
  const [status, setStatus]           = useState<'idle' | 'recording' | 'processing' | 'error'>('idle');
  const [errorMsg, setErrorMsg]       = useState('');
  const [bars, setBars]               = useState<number[]>([30, 45, 60, 70, 60, 45, 30]);

  const mediaRecorderRef  = useRef<MediaRecorder | null>(null);
  const chunksRef         = useRef<Blob[]>([]);
  const analyserRef       = useRef<AnalyserNode | null>(null);
  const animFrameRef      = useRef<number | null>(null);
  const streamRef         = useRef<MediaStream | null>(null);

  // Gerçek ses seviyelerini animate et
  const animateBars = useCallback(() => {
    if (!analyserRef.current) return;
    const data = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(data);

    // 7 bar için frekans aralıklarından örnek al
    const step = Math.floor(data.length / 7);
    const newBars = Array.from({ length: 7 }, (_, i) => {
      const val = data[i * step] || 0;
      return Math.max(8, (val / 255) * 80);
    });
    setBars(newBars);
    animFrameRef.current = requestAnimationFrame(animateBars);
  }, []);

  const stopAnimation = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setBars([30, 45, 60, 70, 60, 45, 30]);
  }, []);

  const handleToggle = useCallback(async () => {
    // ── KAYDI DURDUR ──────────────────────────────────────
    if (recording) {
      setRecording(false);
      mediaRecorderRef.current?.stop();
      return;
    }

    // ── KAYDI BAŞLAT ──────────────────────────────────────
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        }
      });
      streamRef.current = stream;

      // Ses analizi
      const ctx      = new AudioContext();
      const source   = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Kayıt
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopAnimation();
        stream.getTracks().forEach(t => t.stop());

        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size < 1000) {
          setStatus('idle');
          return; // çok kısa kayıt
        }

        setStatus('processing');
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice.webm');
          const res  = await fetch(`${API_BASE}/transcribe`, { method: 'POST', body: fd });
          const data = await res.json();
          if (data.text?.trim()) {
            onTranscribed?.(data.text.trim());
          }
        } catch {
          setErrorMsg('Transcription hatası');
        }
        setStatus('idle');
      };

      recorder.start();
      setRecording(true);
      setStatus('recording');
      animateBars();

    } catch (err) {
      setErrorMsg('Mikrofon erişimi reddedildi');
      setStatus('error');
    }
  }, [recording, animateBars, stopAnimation, onTranscribed]);

  // Temizlik
  useEffect(() => () => {
    stopAnimation();
    streamRef.current?.getTracks().forEach(t => t.stop());
  }, [stopAnimation]);

  const isListening  = recording;
  const isProcessing = status === 'processing';

  const statusLabel = isProcessing
    ? 'İŞLENİYOR...'
    : isListening ? 'DİNLİYOR' : 'BAŞLATMAK İÇİN TIKLA';

  const statusSub = isProcessing
    ? 'VOICE_TRANSCRIBING :: WHISPER'
    : isListening
      ? 'VOICE_CAPTURE_ACTIVE :: LIVE'
      : 'VOICE_CAPTURE_PAUSED :: IDLE';

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] relative py-8 select-none">

      {/* ── Ana daire ── */}
      <div className="relative">
        <button
          onClick={handleToggle}
          disabled={isProcessing}
          className={`w-[280px] h-[280px] rounded-full flex items-center justify-center cursor-pointer transition-all duration-500 disabled:cursor-wait ${
            isListening ? 'animate-pulse-glow' : ''
          }`}
          style={{
            background: isListening
              ? 'radial-gradient(circle, var(--color-bg) 0%, var(--color-bg) 60%, transparent 60%), conic-gradient(from 0deg, var(--color-accent-cyan), var(--color-accent-purple), var(--color-accent-cyan))'
              : isProcessing
                ? 'radial-gradient(circle, var(--color-bg) 0%, var(--color-bg) 60%, transparent 60%), conic-gradient(from 0deg, #f59e0b, #d97706, #f59e0b)'
                : 'radial-gradient(circle, var(--color-bg) 0%, var(--color-bg) 60%, transparent 60%), conic-gradient(from 0deg, #374151, #4b5563, #374151)',
          }}
        >
          <div className={`w-[220px] h-[220px] rounded-full bg-theme-panel border-2 flex items-center justify-center transition-colors duration-500 ${
            isListening ? 'border-theme-border' : 'border-gray-700'
          }`}>
            {isProcessing ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
                <span className="text-[10px] text-yellow-400 font-mono">whisper...</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 h-20">
                {bars.map((h, i) => (
                  <div
                    key={i}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      isListening
                        ? 'bg-gradient-to-t from-cyan-primary to-purple-primary'
                        : 'bg-gray-600'
                    }`}
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
            )}
          </div>
        </button>
      </div>

      {/* ── Status ── */}
      <div className="mt-8 text-center">
        <div className={`text-2xl font-light tracking-[0.4em] mb-2 transition-colors duration-500 ${
          isListening ? 'text-theme-text' : isProcessing ? 'text-yellow-400' : 'text-theme-text-muted'
        }`}>
          {statusLabel}
        </div>
        <div className={`font-mono text-xs transition-colors duration-500 ${
          isListening ? 'text-cyan-primary' : isProcessing ? 'text-yellow-500' : 'text-gray-600'
        }`}>
          {statusSub}
        </div>
        {errorMsg && (
          <div className="mt-2 text-red-400 text-xs font-mono">{errorMsg}</div>
        )}
      </div>

      {/* ── İpucu ── */}
      <div className="mt-6 text-center">
        <p className="text-[11px] text-theme-text-faint font-mono">
          {isListening
            ? '● tekrar tıkla → gönder'
            : '○ tıkla → kayıt başlar'}
        </p>
      </div>

      {/* ── Stats ── */}
      <div className="flex justify-center gap-16 mt-10 pt-8 border-t border-dark-border w-full max-w-xs">
        <div className="text-center">
          <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Model</div>
          <div className="text-sm font-semibold text-theme-text">Whisper</div>
        </div>
        <div className="text-center">
          <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Dil</div>
          <div className="text-sm font-semibold text-theme-text">TR / EN</div>
        </div>
        <div className="text-center">
          <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Mod</div>
          <div className="text-sm font-semibold text-cyan-primary">Toggle</div>
        </div>
      </div>
    </div>
  );
}