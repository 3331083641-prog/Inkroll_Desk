import React, { useEffect, useRef, useState } from 'react';
import { BUILTIN_LEVELS, GameEngine } from './core/GameEngine';
import { useGameStore, type GamePhase } from './store/gameStore';
import { PROP_CATALOG, PROP_TYPE_LIST } from './entities/PropCatalog';
import { MOUNT_LIST } from './core/physicsConfig';
import { ScrollHUD } from './ui/ScrollHUD';
import { TouchControls } from './ui/TouchControls';
import { PosterModal } from './ui/PosterModal';
import { AIWorkshopModal } from './ui/AIWorkshopModal';

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const prevPhaseRef = useRef<GamePhase>('title');
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [hoveredChapter, setHoveredChapter] = useState<number>(0);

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
        setGuideOpen(false);
        return;
      }
      if (useGameStore.getState().phase === 'paused') {
        setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workshopOpen, guideOpen, setPhase]);

  const handleOpenWorkshop = () => {
    const current = useGameStore.getState().phase;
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

  const handleStartChapter = (idx: number) => {
    setGuideOpen(false);
    engineRef.current?.startBuiltinLevel(idx);
  };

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
          {/* Subtle top-right guide trigger */}
          <div className="title-top-actions">
            <button
              type="button"
              className="title-guide-btn"
              onClick={() => setGuideOpen(true)}
              aria-expanded={guideOpen}
            >
              <span className="guide-mark" aria-hidden="true">
                ?
              </span>
              <span>玩法图鉴</span>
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
          </header>

          {/* Lower-Horizon Chapter Silk Ribbon & Carved Song Plaque Actions */}
          <section className="title-horizon" aria-label="章节选择与开始">
            <div className="chapter-ribbon" role="tablist" aria-label="书案章节">
              {BUILTIN_LEVELS.map((lv, idx) => {
                const [chNum, chName] = lv.title.split(' · ');
                return (
                  <React.Fragment key={lv.id}>
                    {idx > 0 && (
                      <span className="chapter-dot" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={hoveredChapter === idx}
                      className={`chapter-tab ${hoveredChapter === idx ? 'is-active' : ''}`}
                      onMouseEnter={() => setHoveredChapter(idx)}
                      onFocus={() => setHoveredChapter(idx)}
                      onClick={() => handleStartChapter(idx)}
                    >
                      <span className="chapter-num">{chNum}</span>
                      {chName && (
                        <>
                          <span className="chapter-sep" aria-hidden="true">
                            {' · '}
                          </span>
                          <span className="chapter-sub">{chName}</span>
                        </>
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            <div className="title-actions">
              <button
                type="button"
                className="btn-lacquer-primary plaque"
                onClick={() => handleStartChapter(hoveredChapter)}
              >
                展卷开滚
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

      {/* Slide-Over 玩法图鉴 & 操控指南 Drawer (only visible when clicked) */}
      {guideOpen && (
        <div
          className="drawer-scrim"
          role="dialog"
          aria-modal="true"
          aria-label="玩法图鉴与操控说明"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <aside className="guide-drawer">
            <div className="guide-drawer-head">
              <h2>玩法图鉴</h2>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setGuideOpen(false)}
                aria-label="关闭图鉴"
              >
                ✕
              </button>
            </div>

            <div className="guide-section">
              <h3>六大文房奇物</h3>
              <ul className="guide-prop-list">
                {PROP_TYPE_LIST.map((type) => {
                  const def = PROP_CATALOG[type];
                  return (
                    <li key={type} className="guide-prop-item">
                      <span className="prop-swatch" style={{ backgroundColor: def.colorHex }} />
                      <div className="guide-prop-copy">
                        <div className="guide-prop-head">
                          <strong>{def.name}</strong>
                          <span>{def.traitBadge}</span>
                        </div>
                        <p>{def.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="guide-section">
              <h3>四款可换座驾（数字键 1–4）</h3>
              <ul className="guide-mount-list">
                {MOUNT_LIST.map((m) => (
                  <li key={m.id}>
                    <span className="key-cap">{m.keyNum}</span>
                    <strong>{m.name}</strong>
                    <span>{m.desc}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="guide-section">
              <h3>操控方式</h3>
              <dl className="guide-key-grid">
                <div>
                  <dt>WASD / 方向键</dt>
                  <dd>滚动前行，按 S 狸奴翻身倒踩急刹</dd>
                </div>
                <div>
                  <dt>Space 空格</dt>
                  <dd>短按甩出外层杂物瘦身，长按蓄力发射炮弹</dd>
                </div>
                <div>
                  <dt>Q / E / 右键拖动</dt>
                  <dd>旋转观察视角，Shift + Q/E 快捷 90° 转向</dd>
                </div>
                <div>
                  <dt>R / F2 / Tab</dt>
                  <dd>R 秒回检查点，F2 或 Tab 打开物理调参面板</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      )}

      {/* Active Gameplay Minimalist HUD & Mobile Touch Layer */}
      {phase === 'playing' && (
        <>
          <ScrollHUD engineRef={engineRef} onOpenWorkshop={handleOpenWorkshop} />
          <TouchControls engineRef={engineRef} />
        </>
      )}

      {/* Refined Pause Dialog */}
      {phase === 'paused' && (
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
