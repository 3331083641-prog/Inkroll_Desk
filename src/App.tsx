import React, { useEffect, useRef, useState } from 'react';
import { BUILTIN_LEVELS, GameEngine } from './core/GameEngine';
import { useGameStore } from './store/gameStore';
import { ScrollHUD } from './ui/ScrollHUD';
import { TouchControls } from './ui/TouchControls';
import { PosterModal } from './ui/PosterModal';
import { AIWorkshopModal } from './ui/AIWorkshopModal';

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [workshopOpen, setWorkshopOpen] = useState(false);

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

  const handleOpenWorkshop = () => {
    setWorkshopOpen(true);
  };

  return (
    <div className="app-shell">
      <div ref={canvasHostRef} className="webgl-host" />

      {/* Loading Scroll Screen */}
      {phase === 'loading' && (
        <div className="overlay-center loading-overlay">
          <div className="title-scroll-card compact">
            <div className="seal-stamp-logo">滚墨</div>
            <h1 className="game-logo">滚墨惊案</h1>
            <p className="loading-sub">{loadingText}</p>
            <div className="loading-bar">
              <div className="loading-bar-fill" style={{ width: `${loadingProgress}%` }} />
            </div>
            <div className="loading-pct">{loadingProgress}%</div>
          </div>
        </div>
      )}

      {/* Title Screen Scroll Overlay (with live 3D rotating Song miniature desk behind!) */}
      {phase === 'title' && (
        <div className="overlay-center title-overlay">
          <div className="title-scroll-card">
            <div className="title-top-row">
              <span className="seal-stamp-logo">宋案</span>
              <div>
                <div className="title-eyebrow">第21届中国好创意大赛 · 百度S5 AI互动内容专项赛</div>
                <h1 className="game-logo">滚墨惊案 <span>Inkroll Desk</span></h1>
              </div>
            </div>

            <p className="title-tagline">
              纸艺小狸奴脚踏生松烟墨团，滚遍放大 50 倍的宋明文房书案！粘附铜钱、朱砂、宣纸鹤、竹算筹、天青瓷珠与磁石，借力打力、蓄力甩墨瘦身或炮击铜铃，直冲白玉玉玺！
            </p>

            <div className="level-cards">
              {BUILTIN_LEVELS.map((lv, idx) => (
                <button
                  key={lv.id}
                  type="button"
                  className="level-card"
                  onClick={() => engineRef.current?.startBuiltinLevel(idx)}
                >
                  <span className="lv-num">0{idx + 1}</span>
                  <strong>{lv.title}</strong>
                  <small>{lv.subtitle}</small>
                </button>
              ))}
            </div>

            <div className="title-cta-row">
              <button
                type="button"
                className="scroll-cta primary"
                onClick={() => engineRef.current?.startBuiltinLevel(0)}
              >
                展卷开滚 · 第一回
              </button>
              <button type="button" className="scroll-cta gold" onClick={handleOpenWorkshop}>
                AI 一句话造案工坊
              </button>
            </div>

            <div className="title-traits">
              <span>🪙 铜钱压重/炮弹</span>
              <span>🟥 朱砂高弹跃坑</span>
              <span>🕊 纸鹤热风滑翔</span>
              <span>🎋 算筹拄拐颠簸</span>
              <span>🫧 瓷珠修圆提速</span>
              <span>🧲 磁石吸青铜尺</span>
              <span>🥮 1-4 四款座驾换乘（麻团掉酥屑）</span>
              <span>🐾 S键狸奴翻身倒踩急刹</span>
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD & Dual-Platform Controls */}
      {phase === 'playing' && (
        <>
          <ScrollHUD engineRef={engineRef} onOpenWorkshop={handleOpenWorkshop} />
          <TouchControls engineRef={engineRef} />
        </>
      )}

      {/* Pause Overlay */}
      {phase === 'paused' && (
        <div className="modal-backdrop">
          <div className="pause-card">
            <div className="poster-badge">案头小憩</div>
            <h2>暂停中</h2>
            <div className="poster-btn-stack">
              <button type="button" className="scroll-cta primary" onClick={() => setPhase('playing')}>
                继续闯关
              </button>
              <button
                type="button"
                className="scroll-cta ghost"
                onClick={() => engineRef.current?.restartCurrentLevel()}
              >
                重新开始本回
              </button>
              <button type="button" className="scroll-cta gold" onClick={handleOpenWorkshop}>
                打开 AI 一句话造案
              </button>
              <button type="button" className="scroll-cta ghost" onClick={() => setPhase('title')}>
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

      {/* AI "一句话造案" Mini-Workshop Modal */}
      {workshopOpen && (
        <AIWorkshopModal engineRef={engineRef} onClose={() => setWorkshopOpen(false)} />
      )}
    </div>
  );
};
