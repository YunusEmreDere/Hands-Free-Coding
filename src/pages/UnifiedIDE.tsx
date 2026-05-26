import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileEntry, flattenFiles, countFolders } from '../types/explorer';
import { DEMO_PROJECT } from '../data/demoProject';
import FolderTree from '../components/explorer/FolderTree';
import FolderSelectModal from '../components/explorer/FolderSelectModal';
import ChatInterface from '../components/ChatInterface';
import Visualizer from '../components/Visualizer';
import useChatStore from '../store/chatStore';

const API_BASE = 'http://127.0.0.1:8000';
const AUTO_REFRESH_INTERVAL = 30_000;

export default function UnifiedIDE() {
  const navigate = useNavigate();

  const [showChats, setShowChats] = useState(false);
  const {
    chatHistory,
    currentChatId,
    createNewChat,
    switchChat,
    setCurrentChatPath,
    clearSession,
    loadMessagesFromDb,
    loadUserHistory
  } = useChatStore();

  useEffect(() => {
    loadUserHistory();
  }, [loadUserHistory]);

  // ── Project state ─────────────────────────────────────────
  const [project, setProject]           = useState<FileEntry>(DEMO_PROJECT);
  const [allFiles, setAllFiles]         = useState<FileEntry[]>(() => flattenFiles(DEMO_PROJECT));
  const [selectedFile, setSelectedFile] = useState<FileEntry | null>(null);
  const [projectName, setProjectName] = useState(
  localStorage.getItem("project_name") || 'Demo Project'
  );

  // ── UI state ──────────────────────────────────────────────
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [filePreview, setFilePreview] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // ── Voice state ───────────────────────────────────────────
  const [voiceInput, setVoiceInput] = useState<string | null>(null);

  // ── Refresh state ─────────────────────────────────────────
  const projectPathRef = useRef<string | null>(localStorage.getItem("project_path"));
  const [autoRefresh, setAutoRefresh]       = useState(true);
  const [lastRefreshed, setLastRefreshed]   = useState<Date | null>(null);
  const [refreshing, setRefreshing]         = useState(false);

  const [projectLoading, setProjectLoading] = useState(false);


  useEffect(() => { setAllFiles(flattenFiles(project)); }, [project]);

  const handleProjectLoad = useCallback((tree: FileEntry, name: string, path: string) => {
    projectPathRef.current = path;
    setCurrentChatPath(path);
    setProject(tree);
    setProjectName(name);
    setSelectedFile(null);
    setLastRefreshed(new Date());
    setShowFolderModal(false);

    // ← ekle: DB'ye kaydet
    const sessionId = localStorage.getItem("session_id");
    if (sessionId) {
      fetch(`${API_BASE}/update-session-path`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: parseInt(sessionId),
          root_path: path
        }),
      }).catch(console.error);
    }
  }, [setCurrentChatPath]);

  useEffect(() => {
    // Aktif chat'in path'ini store'dan al
    const currentChat = chatHistory.find(c => c.id === currentChatId);
    const savedPath = currentChat?.rootPath || null;

    if (!savedPath) {
      // Aktif chat'in bir path'i yoksa otomatik olarak demo veya varsayılana çek
      setProject(DEMO_PROJECT);
      setProjectName('Demo Project');
      return;
    }

    projectPathRef.current = savedPath;
    setProjectLoading(true);

    fetch(`${API_BASE}/read-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: savedPath }),
    })
      .then(res => res.json())
      .then((tree: FileEntry) => {
        setProject(tree);
        setLastRefreshed(new Date());
      })
      .catch(console.error)
      .finally(() => setProjectLoading(false));
  }, [currentChatId, chatHistory]);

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

  return (
    <div className="h-screen bg-theme-bg text-theme-text flex flex-col overflow-hidden font-sans">

      {/* ══════════════════ TOP BAR ══════════════════ */}
      <header className="h-11 flex items-center gap-3 px-4 border-b border-theme-border flex-shrink-0 bg-theme-bg/95 backdrop-blur-sm">
        <button
          onClick={() => {
            clearSession();
            localStorage.removeItem("project_path");
            localStorage.removeItem("project_name");
            navigate('/');
          }}
          className="w-20 h-7 bg-purple-primary rounded-md flex items-center justify-center text-[10px] font-black text-white flex-shrink-0 hover:bg-red-500/80 transition-colors"
          title="Çıkış Yap"
        >Log Out</button>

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

      <div className="relative">
        <button
          onClick={() => setShowChats(v => !v)}
          className="px-2.5 py-1 text-xs bg-purple-primary/15 border border-purple-primary/35 rounded text-purple-primary hover:bg-purple-primary/25 transition-all"
        >
          💬 Chatler ({chatHistory.length})
        </button>

        {showChats && (
          <div className="absolute top-8 left-0 z-50 w-48 bg-theme-panel border border-theme-border rounded-lg shadow-xl overflow-hidden">
            <button
              onClick={() => { createNewChat(); setShowChats(false); }}
              className="w-full px-3 py-2 text-xs text-left text-purple-primary hover:bg-purple-primary/10 border-b border-theme-border transition-all"
            >
              ➕ Yeni Chat
            </button>
            {chatHistory.length === 0 ? (
              <p className="px-3 py-2 text-xs text-theme-text-faint">Henüz chat yok</p>
            ) : (
              chatHistory.map((chat) => (
                <button
                  key={chat.id}
                  onClick={async() => { 
                    switchChat(chat.id);
                    setShowChats(false);

                    await loadMessagesFromDb(chat.id.toString());

                    // O chat'in path'ini yükle
                    const targetPath = chat.rootPath || null;
                    projectPathRef.current = targetPath;

                    if (targetPath) {
                      setProjectName(chat.title);
                      setProjectLoading(true);
                      fetch(`${API_BASE}/read-folder`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ path: targetPath }),
                      })
                        .then(res => res.json())
                        .then((tree: FileEntry) => {
                          setProject(tree);
                          setSelectedFile(null);
                          setLastRefreshed(new Date());
                        })
                        .catch(console.error)
                        .finally(() => setProjectLoading(false));
                    } else {
                      // Bu chat'in path'i yoksa demo'ya dön
                      setProject(DEMO_PROJECT);
                      setProjectName('Demo Project');
                      setSelectedFile(null);
                    }
                  }}
                  className={`w-full px-3 py-2 text-xs text-left truncate transition-all ${
                    chat.id === currentChatId
                      ? 'bg-purple-primary/20 text-white'
                      : 'text-theme-text-muted hover:bg-theme-surface'
                  }`}
                >
                  {chat.id === currentChatId ? '🔵 ' : '💬 '}{chat.title}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => navigate('/settings')}
        className="px-2.5 py-1 text-xs bg-theme-surface border border-theme-border rounded text-theme-text-muted hover:text-theme-text hover:border-purple-primary/40 transition-all"
        title="Ayarlar"
      >
        ⚙️
      </button>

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
              {projectLoading ? (
                <div className="flex items-center justify-center h-full gap-2 text-xs text-theme-text-faint">
                  <span className="animate-spin">⏳</span> Proje yükleniyor...
                </div>
              ) : (
                <FolderTree
                  node={project}
                  depth={0}
                  selectedFile={selectedFile?.path || null}
                  onSelect={(f) => {
                    setSelectedFile(f);
                    console.log('Seçilen dosya:', f.type, f.path); // ← ekle
                    if (f.type === 'file') {
                      setPreviewLoading(true);
                      fetch(`${API_BASE}/read-file-content`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ path: f.path }),
                      })
                        .then(res => res.json())
                        .then(data => {
                          console.log('Backend cevabı:', data.content?.length); // ← ekle
                          setFilePreview(data.content ?? '');
                        })
                        .catch(err => {
                          console.error('Hata:', err);
                          setFilePreview('');
                        })
                        .finally(() => setPreviewLoading(false));
                    } else {
                      setFilePreview('');
                    }
                  }}
                />
              )}
            </div>
          </div>

          <div className="flex flex-col" style={{ flex: '3 1 0', minHeight: 0 }}>
            <div className="h-9 flex items-center justify-between px-3 border-b border-theme-border flex-shrink-0">
              <span className="text-[11px] font-semibold text-theme-text-muted uppercase tracking-wider">
                📄 {selectedFile ? selectedFile.name : 'Önizleme'}
              </span>
              {selectedFile && (
                <span className="text-[10px] text-theme-text-faint font-mono">
                  {filePreview.split('\n').length} satır
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
              {previewLoading ? (
                <div className="flex items-center justify-center h-full gap-2 text-xs text-theme-text-faint">
                  <span className="animate-spin">⏳</span> Yükleniyor...
                </div>
              ) : !selectedFile ? (
                <div className="flex items-center justify-center h-full text-xs text-theme-text-faint">
                  Dosya seçin
                </div>
              ) : filePreview === '' ? (
                <div className="flex items-center justify-center h-full text-xs text-theme-text-faint">
                  İçerik yok
                </div>
              ) : (
                <pre className="p-3 text-[11px] font-mono text-theme-text-secondary leading-5 whitespace-pre-wrap break-all">
                  {filePreview}
                </pre>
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
