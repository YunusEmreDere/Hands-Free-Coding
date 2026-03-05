import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileEntry, flattenFiles, countFolders } from '../types/explorer';
import { DEMO_PROJECT } from '../data/demoProject';
import FolderTree from '../components/explorer/FolderTree';
import SingleFileGraph from '../components/explorer/SingleFileGraph';
import GlobalGraph from '../components/explorer/GlobalGraph';
import FolderSelectModal from '../components/explorer/FolderSelectModal';
import ChatInterface from '../components/ChatInterface';
import Visualizer from '../components/Visualizer';

const API_BASE = 'http://127.0.0.1:8000';
const AUTO_REFRESH_INTERVAL = 30_000;

export default function UnifiedIDE() {
  const navigate = useNavigate();

  // ── Project state ─────────────────────────────────────────
  const [project, setProject]           = useState<FileEntry>(DEMO_PROJECT);
  const [allFiles, setAllFiles]         = useState<FileEntry[]>(() => flattenFiles(DEMO_PROJECT));
  const [selectedFile, setSelectedFile] = useState<FileEntry | null>(null);
  const [projectName, setProjectName]   = useState('Demo Project');

  // ── UI state ──────────────────────────────────────────────
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [graphMode, setGraphMode]             = useState<'file' | 'global'>('file');

  // ── Voice state ───────────────────────────────────────────
  const [voiceInput, setVoiceInput] = useState<string | null>(null);

  // ── Refresh state ─────────────────────────────────────────
  const projectPathRef                      = useRef<string | null>(null);
  const [autoRefresh, setAutoRefresh]       = useState(true);
  const [lastRefreshed, setLastRefreshed]   = useState<Date | null>(null);
  const [refreshing, setRefreshing]         = useState(false);

  useEffect(() => { setAllFiles(flattenFiles(project)); }, [project]);

  const handleProjectLoad = useCallback((tree: FileEntry, name: string, path: string) => {
    projectPathRef.current = path;
    setProject(tree);
    setProjectName(name);
    setSelectedFile(null);
    setLastRefreshed(new Date());
    setShowFolderModal(false);
  }, []);

  const refreshProject = useCallback(async (silent = false) => {
    const path = projectPathRef.current;
    if (!path) return;
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch(`${API_BASE}/read-folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
      });
      if (!res.ok) throw new Error('Refresh failed');
      const tree: FileEntry = await res.json();
      setProject(tree);
      setLastRefreshed(new Date());
      if (selectedFile) {
        const newFiles = flattenFiles(tree);
        setSelectedFile(newFiles.find(f => f.path === selectedFile.path) || null);
      }
    } catch (err) {
      console.error('Refresh error:', err);
    }
    if (!silent) setRefreshing(false);
  }, [selectedFile]);

  useEffect(() => {
    if (!autoRefresh || !projectPathRef.current) return;
    const id = setInterval(() => refreshProject(true), AUTO_REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, [autoRefresh, refreshProject]);

  // Visualizer'dan gelen metin → ChatInterface'e ilet, sonra sıfırla
  const handleTranscribed = useCallback((text: string) => {
    setVoiceInput(text);
  }, []);

  const handleVoiceInputConsumed = useCallback(() => {
    setVoiceInput(null);
  }, []);

  const hasProject = projectPathRef.current !== null;
  const totalEdges = allFiles.reduce(
    (s, f) => s + (f.imports || []).filter(i => allFiles.some(a => a.path === i)).length, 0
  );

  return (
    <div className="h-screen bg-theme-bg text-theme-text flex flex-col overflow-hidden font-sans">

      {/* ══════════════════ TOP BAR ══════════════════ */}
      <header className="h-11 flex items-center gap-3 px-4 border-b border-theme-border flex-shrink-0 bg-theme-bg/95 backdrop-blur-sm">

        <button
          onClick={() => navigate('/dashboard')}
          className="w-7 h-7 bg-purple-primary rounded-md flex items-center justify-center text-[10px] font-black text-white flex-shrink-0 hover:bg-purple-primary/80 transition-colors"
          title="Dashboard'a dön"
        >VC</button>

        <span className="text-sm font-semibold text-theme-text-secondary truncate max-w-[140px]">
          {projectName}
        </span>

        <button
          onClick={() => setShowFolderModal(true)}
          className="px-2.5 py-1 text-xs bg-purple-primary/15 border border-purple-primary/35 rounded text-purple-primary hover:bg-purple-primary/25 transition-all"
        >📂 Bağla</button>

        {hasProject && (
          <button
            onClick={() => refreshProject(false)}
            disabled={refreshing}
            className="px-2 py-1 text-xs bg-theme-surface border border-theme-border rounded text-theme-text-muted hover:text-theme-text hover:border-purple-primary/40 transition-all disabled:opacity-40"
          >
            <span className={refreshing ? 'animate-spin inline-block' : ''}>🔄</span>
          </button>
        )}

        <div className="flex-1 min-w-0" />

        {selectedFile && (
          <div className="hidden md:flex items-center gap-1 text-[11px] font-mono overflow-hidden max-w-[340px]">
            {selectedFile.path.split('/').map((seg, i, arr) => (
              <span key={i} className="flex items-center gap-1 flex-shrink-0">
                {i > 0 && <span className="text-theme-text-faint">/</span>}
                <span className={i === arr.length - 1 ? 'text-purple-primary font-semibold' : 'text-theme-text-faint'}>
                  {seg}
                </span>
              </span>
            ))}
          </div>
        )}

        <div className="flex-1 min-w-0" />

        {hasProject && (
          <button
            onClick={() => setAutoRefresh(v => !v)}
            className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded border transition-all ${
              autoRefresh
                ? 'border-green-500/30 bg-green-500/8 text-green-400'
                : 'border-theme-border text-theme-text-faint hover:border-theme-border-alt'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? 'bg-green-400' : 'bg-theme-text-faint'}`} />
            {autoRefresh ? 'Canlı' : 'Manuel'}
            {lastRefreshed && autoRefresh && (
              <span className="opacity-50">
                · {lastRefreshed.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </button>
        )}

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-green-500/25 bg-green-500/5">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-[10px] text-green-400 font-mono uppercase tracking-wider">Hazır</span>
        </div>
      </header>

      {/* ══════════════════ MAIN ══════════════════ */}
      <div className="flex-1 flex min-h-0 overflow-hidden">

        {/* ── 1. Visualizer ── */}
        <aside
          className="border-r border-theme-border flex flex-col min-w-0 bg-theme-bg overflow-hidden"
          style={{ flex: '1 1 0' }}
        >
          <div className="h-9 flex items-center px-3 border-b border-theme-border flex-shrink-0">
            <span className="text-[11px] font-semibold text-theme-text-muted uppercase tracking-wider">🎙️ Ses Görselleştirici</span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <Visualizer onTranscribed={handleTranscribed} />
          </div>
        </aside>

        {/* ── 2. Chat ── */}
        <main
          className="border-r border-theme-border flex flex-col min-w-0 bg-theme-bg overflow-hidden"
          style={{ flex: '1 1 0' }}
        >
          <div className="h-9 flex items-center px-3 border-b border-theme-border flex-shrink-0">
            <span className="text-[11px] font-semibold text-theme-text-muted uppercase tracking-wider">💬 Chat</span>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <ChatInterface
              selectedFile={selectedFile}
              voiceInput={voiceInput}
              onVoiceInputConsumed={handleVoiceInputConsumed}
            />
          </div>
        </main>

        {/* ── 3. File Tree + Graph ── */}
        <aside
          className="flex flex-col min-w-0 bg-theme-bg"
          style={{ flex: '1 1 0' }}
        >
          <div className="flex flex-col border-b border-theme-border" style={{ flex: '2 1 0', minHeight: 0 }}>
            <div className="h-9 flex items-center justify-between px-3 border-b border-theme-border flex-shrink-0">
              <span className="text-[11px] font-semibold text-theme-text-muted uppercase tracking-wider">📁 {projectName}</span>
              <span className="text-[10px] text-theme-text-faint font-mono">{allFiles.length} dosya · {countFolders(project)} klasör</span>
            </div>
            <div className="flex-1 overflow-y-auto py-1 px-1">
              <FolderTree
                node={project}
                depth={0}
                selectedFile={selectedFile?.path || null}
                onSelect={(f) => setSelectedFile(f)}
              />
            </div>
          </div>

          <div className="flex flex-col" style={{ flex: '3 1 0', minHeight: 0 }}>
            <div className="h-9 flex items-center justify-between px-3 border-b border-theme-border flex-shrink-0">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setGraphMode('file')}
                  className={`px-2.5 py-1 text-[11px] rounded transition-all ${
                    graphMode === 'file'
                      ? 'bg-purple-primary/20 text-purple-primary font-medium'
                      : 'text-theme-text-faint hover:text-theme-text-muted'
                  }`}
                >Tekli Dosya</button>
                <button
                  onClick={() => setGraphMode('global')}
                  className={`px-2.5 py-1 text-[11px] rounded transition-all ${
                    graphMode === 'global'
                      ? 'bg-cyan-primary/20 text-cyan-primary font-medium'
                      : 'text-theme-text-faint hover:text-theme-text-muted'
                  }`}
                >Tüm Proje</button>
              </div>
              <span className="text-[10px] text-theme-text-faint font-mono">{totalEdges} import</span>
            </div>

            <div className="flex-1 min-h-0">
              {graphMode === 'file'
                ? <SingleFileGraph file={selectedFile} allFiles={allFiles} />
                : <GlobalGraph allFiles={allFiles} onSelectFile={(f) => setSelectedFile(f)} />
              }
            </div>

            <div className="px-3 py-2 border-t border-theme-border flex flex-wrap gap-3 text-[9px] text-theme-text-faint font-mono uppercase tracking-wider flex-shrink-0">
              {graphMode === 'file' ? (
                <>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-primary inline-block" />Seçili</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border border-purple-primary inline-block" />Import eden</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border border-cyan-primary inline-block" />Import edilen</span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-primary inline-block" />İkisi de</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border border-cyan-primary inline-block" />Import ediyor</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border border-purple-primary inline-block" />Ediliyor</span>
                </>
              )}
            </div>
          </div>
        </aside>
      </div>

      <FolderSelectModal
        isOpen={showFolderModal}
        onClose={() => setShowFolderModal(false)}
        onProjectLoad={handleProjectLoad}
      />
    </div>
  );
}