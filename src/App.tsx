import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './core/GameEngine';
import { useGameStore, type GamePhase } from './store/gameStore';
import { CHAPTER_ENVIRONMENTS, OBSTACLE_STATS } from './levels/obstacleCatalog';
import { ScrollHUD } from './ui/ScrollHUD';
import { TouchControls } from './ui/TouchControls';
import { InkDrawOverlay } from './ui/InkDrawOverlay';
import { PosterModal } from './ui/PosterModal';
import { AIWorkshopModal } from './ui/AIWorkshopModal';
import { ObstacleCompendiumModal } from './ui/ObstacleCompendiumModal';

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const chapterTrackRef = useRef<HTMLDivElement | null>(null);
  const prevPhaseRef = useRef<GamePhase>('title');
  const prevGuidePhaseRef = useRef<GamePhase>('title');

  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideInitialTab, setGuideInitialTab] = useState<'ink_world' | 'compendium' | 'props' | 'controls'>('compendium');
  const [guideInitialChapter, setGuideInitialChapter] = useState<number>(0);
  const [selectedChapter, setSelectedChapter] = useState<number>(0);

  const { phase, loadingProgress, loadingText, setPhase } = useGameStore();

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new GameEngine(host);
    engineRef.current = engine;
    void engine.initialize();
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      if (workshopOpen) {
        handleCloseWorkshop();
        return;
      }
      if (guideOpen) {
        handleCloseGuide();
        return;
      }
      const state = useGameStore.getState();
      if (state.phase === 'playing' && state.inkDrawMode) {
        // Handled cleanly by GameEngine Escape handler (exits draw mode before pause)
        return;
      }
      if (state.phase === 'paused') {
        setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workshopOpen, guideOpen, setPhase]);

  const handleOpenWorkshop = () => {
    const state = useGameStore.getState();
    if (state.inkDrawMode) {
      engineRef.current?.toggleInkDrawMode(false);
    }
    const current = state.phase;
    prevPhaseRef.current = current;
    if (current === 'playing') {
      setPhase('workshop');
    }
    setGuideOpen(false);
    setWorkshopOpen(true);
  };

  const handleCloseWorkshop = () => {
    setWorkshopOpen(false);
    if (useGameStore.getState().phase === 'workshop') {
      setPhase(prevPhaseRef.current === 'playing' ? 'playing' : 'title');
    }
  };

  const handleOpenGuide = (
    chapterFilter = 0,
    tab: 'ink_world' | 'compendium' | 'props' | 'controls' = 'compendium'
  ) => {
    const state = useGameStore.getState();
    if (state.inkDrawMode) {
      engineRef.current?.toggleInkDrawMode(false);
    }
    const current = state.phase;
    prevGuidePhaseRef.current = current;
    if (current === 'playing') {
      setPhase('paused');
    }
    setWorkshopOpen(false);
    setGuideInitialTab(tab);
    setGuideInitialChapter(chapterFilter);
    setGuideOpen(true);
  };

  const handleCloseGuide = () => {
    setGuideOpen(false);
    if (prevGuidePhaseRef.current === 'playing' && useGameStore.getState().phase === 'paused') {
      setPhase('playing');
    }
  };

  const handlePreviewChapter = (idx: number) => {
    const clamped = Math.max(0, Math.min(CHAPTER_ENVIRONMENTS.length - 1, idx));
    setSelectedChapter(clamped);
    engineRef.current?.previewChapterTheme?.(clamped);
  };

  const handleStepChapter = (delta: -1 | 1) => {
    const next = (selectedChapter + delta + CHAPTER_ENVIRONMENTS.length) % CHAPTER_ENVIRONMENTS.length;
    handlePreviewChapter(next);
    const track = chapterTrackRef.current;
    if (track) {
      const target = track.children[next] as HTMLElement | undefined;
      target?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const handleStartChapter = (idx: number) => {
    const clamped = Math.max(0, Math.min(CHAPTER_ENVIRONMENTS.length - 1, idx));
    setSelectedChapter(clamped);
    setGuideOpen(false);
    setWorkshopOpen(false);
    engineRef.current?.startBuiltinLevel(clamped);
  };

  const activeChapter = CHAPTER_ENVIRONMENTS[selectedChapter] ?? CHAPTER_ENVIRONMENTS[0];

  return (
    <div className="app-shell">
      <div ref={canvasHostRef} className="webgl-host" />

      {/* Minimalist Ink-Wash Loading Veil */}
      {phase === 'loading' && (
        <div className="loading-stage" role="status" aria-live="polite">
          <div className="loading-column">
            <div className="loading-emblem">
              <span className="seal-chop" aria-hidden="true">
                滚墨
              </span>
              <h1 className="loading-wordmark">滚墨惊案</h1>
            </div>
            <div className="loading-track">
              <div className="loading-fill" style={{ width: `${loadingProgress}%` }} />
            </div>
            <div className="loading-meta">
              <span>{loadingText}</span>
              <span className="tabular">{loadingProgress}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Art-Directed Full-Bleed Minimalist Song Title Stage */}
      {phase === 'title' && (
        <main className="title-stage" aria-label="滚墨惊案 主界面">
          {/* Subtle top-right guide & 120-obstacle compendium trigger */}
          <div className="title-top-actions">
            <button
              type="button"
              className="title-guide-btn"
              onClick={() => handleOpenGuide(0)}
              aria-expanded={guideOpen}
            >
              <span className="guide-mark" aria-hidden="true">
                典
              </span>
              <span>玩法图鉴</span>
              <span className="title-guide-count tabular">{OBSTACLE_STATS.total}机枢</span>
            </button>
          </div>

          {/* Left Editorial Clearing: Vertical Luminous Calligraphy Monument + Seal + Latin + Whisper */}
          <header className="title-monument">
            <div className="title-calligraphy-lockup">
              <h1 className="title-vertical">滚墨惊案</h1>
              <span className="seal-chop title-seal" aria-label="宋案印章">
                宋案
              </span>
            </div>
            <span className="title-latin">INKROLL DESK</span>
            <p className="title-whisper">一团生墨，踏案惊鸿</p>
            <button
              type="button"
              className="title-v7-badge"
              onClick={() => handleOpenGuide(0, 'ink_world')}
              title="查看「一笔成案」AI 手绘造物玩法介绍"
            >
              <span className="title-v7-dot" aria-hidden="true" />
              <span>AI 一笔成案 × 百廿机枢</span>
            </button>
          </header>

          {/* Lower-Horizon 8-Chapter Differentiated Silk Selector & Carved Song Plaque Actions */}
          <section className="title-horizon" aria-label="八回章节选择与开始">
            {/* Active Chapter Environment & Subtitle Whisper Bar */}
            <div className="chapter-preview-bar" aria-live="polite">
              <span
                className="chapter-preview-dot"
                style={{
                  backgroundColor: activeChapter.themeColor,
                  boxShadow: `0 0 10px ${activeChapter.themeColor}`,
                }}
                aria-hidden="true"
              />
              <span className="chapter-preview-env">{activeChapter.environmentName}</span>
              <span className="chapter-preview-count tabular">{activeChapter.obstacleCount}道机枢</span>
              <span className="chapter-preview-sep" aria-hidden="true">
                ·
              </span>
              <span className="chapter-preview-sub">{activeChapter.subtitle}</span>
            </div>

            {/* 8-Chapter Silk Plaque Strip (4×2 Desktop Grid / Snap-Scroll Ribbon with Arrows on Mobile) */}
            <div className="chapter-selector-shell">
              <button
                type="button"
                className="chapter-nav-btn"
                onClick={() => handleStepChapter(-1)}
                aria-label="上一回"
              >
                ‹
              </button>

              <div
                ref={chapterTrackRef}
                className="chapter-plaque-grid"
                role="tablist"
                aria-label="书案八回章节"
              >
                {CHAPTER_ENVIRONMENTS.map((ch, idx) => {
                  const isActive = selectedChapter === idx;
                  return (
                    <button
                      key={ch.levelId}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`chapter-plaque ${isActive ? 'is-active' : ''}`}
                      style={{ '--ch-accent': ch.themeColor } as React.CSSProperties}
                      onMouseEnter={() => handlePreviewChapter(idx)}
                      onFocus={() => handlePreviewChapter(idx)}
                      onClick={() => handlePreviewChapter(idx)}
                      onDoubleClick={() => handleStartChapter(idx)}
                    >
                      <span className="chapter-plaque-top">
                        <span className="chapter-plaque-num">{ch.chapterNumeral}</span>
                        <span className="chapter-plaque-stages tabular">{ch.obstacleCount}道机枢</span>
                      </span>
                      <span className="chapter-plaque-main">
                        <span className="chapter-plaque-title">{ch.title}</span>
                        <span className="chapter-plaque-env">
                          <i
                            className="chapter-plaque-env-dot"
                            style={{ backgroundColor: ch.themeColor }}
                            aria-hidden="true"
                          />
                          {ch.environmentBadge}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="chapter-nav-btn"
                onClick={() => handleStepChapter(1)}
                aria-label="下一回"
              >
                ›
              </button>
            </div>

            <div className="title-actions">
              <button
                type="button"
                className="btn-lacquer-primary plaque"
                onClick={() => handleStartChapter(selectedChapter)}
              >
                展卷开滚 · {activeChapter.chapterNumeral}
              </button>
              <button
                type="button"
                className="btn-lacquer-gold plaque"
                onClick={handleOpenWorkshop}
              >
                AI 一句话造案
              </button>
            </div>
          </section>
        </main>
      )}

      {/* Interactive 120-Obstacle & Puzzle Compendium + 一笔成案 + Props/Mounts/Controls Modal */}
      {guideOpen && (
        <ObstacleCompendiumModal
          initialTab={guideInitialTab}
          initialChapter={guideInitialChapter}
          onClose={handleCloseGuide}
          onPlayChapter={handleStartChapter}
        />
      )}

      {/* Active Gameplay Minimalist HUD, Ink-to-World Calligraphy Canvas & Mobile Touch Layer */}
      {phase === 'playing' && (
        <>
          <ScrollHUD
            engineRef={engineRef}
            onOpenWorkshop={handleOpenWorkshop}
            onOpenGuide={() => {
              const curIdx = useGameStore.getState().currentLevelIndex;
              handleOpenGuide(curIdx >= 0 ? curIdx + 1 : 0, 'compendium');
            }}
          />
          <InkDrawOverlay engineRef={engineRef} />
          <TouchControls engineRef={engineRef} />
        </>
      )}

      {/* Refined Pause Dialog */}
      {phase === 'paused' && !guideOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="游戏暂停"
        >
          <div className="lacquer-dialog pause-dialog">
            <h2>案头小憩</h2>
            <p className="dialog-subtitle">笔墨未干，随时续卷再滚</p>
            <div className="dialog-btn-stack">
              <button
                type="button"
                className="btn-lacquer-primary"
                onClick={() => setPhase('playing')}
              >
                继续闯关
              </button>
              <button
                type="button"
                className="btn-lacquer-gold"
                onClick={handleOpenWorkshop}
              >
                AI 一句话造案
              </button>
              <button
                type="button"
                className="btn-lacquer-ghost"
                onClick={() => {
                  const curIdx = useGameStore.getState().currentLevelIndex;
                  handleOpenGuide(curIdx >= 0 ? curIdx + 1 : 0);
                }}
              >
                百廿机枢图鉴 (120)
              </button>
              <button
                type="button"
                className="btn-lacquer-ghost"
                onClick={() => engineRef.current?.restartCurrentLevel()}
              >
                重新开始本回
              </button>
              <button
                type="button"
                className="btn-lacquer-ghost"
                onClick={() => setPhase('title')}
              >
                返回书案总卷
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory 《文房奇物志》 Poster Modal */}
      {phase === 'victory' && (
        <PosterModal engineRef={engineRef} onOpenWorkshop={handleOpenWorkshop} />
      )}

      {/* AI 一句话造案工坊 Modal */}
      {workshopOpen && (
        <AIWorkshopModal engineRef={engineRef} onClose={handleCloseWorkshop} />
      )}
    </div>
  );
};
