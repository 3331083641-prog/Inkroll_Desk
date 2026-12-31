import React from 'react';
import { useGameStore } from '../store/gameStore';
import { BUILTIN_LEVELS, type GameEngine } from '../core/GameEngine';

interface PosterModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onOpenWorkshop: () => void;
}

export const PosterModal: React.FC<PosterModalProps> = ({ engineRef, onOpenWorkshop }) => {
  const { poster, currentLevelIndex, setPhase } = useGameStore();
  if (!poster) return null;

  const hasNextLevel = currentLevelIndex >= 0 && currentLevelIndex < BUILTIN_LEVELS.length - 1;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = poster.imageDataUrl;
    a.download = `滚墨惊案_文房奇物志_${poster.title}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="通关文房奇物志">
      <div className="poster-modal">
        <div className="poster-preview-col">
          <img src={poster.imageDataUrl} alt={`文房奇物志：${poster.title}`} className="poster-img" />
        </div>

        <div className="poster-actions-col">
          <div className="poster-head-row">
            <span className="seal-chop small" aria-hidden="true">
              {poster.sealText || '玉玺'}
            </span>
            <div>
              <h2 className="poster-title">《{poster.title}》</h2>
              <p className="poster-sub">白玉玉玺通关 · AI 文房奇物鉴定</p>
            </div>
          </div>

          <p className="poster-poem">{poster.poem}</p>

          {poster.inkSummary && (
            <div className="poster-ink-card" aria-label="一笔成案造物评定">
              <div className="poster-ink-head">
                <span className="poster-ink-seal">{poster.inkSummary.styleTitle}</span>
                <span className="poster-ink-metrics tabular">
                  落墨 {poster.inkSummary.createdCount} 笔 · 剩墨 {poster.inkSummary.inkRemaining}/100 · 耗墨 {poster.inkSummary.inkSpent}
                </span>
              </div>
              <p className="poster-ink-review">{poster.inkSummary.styleReview}</p>
            </div>
          )}

          <dl className="poster-stat-grid">
            <div>
              <dt>评定品级</dt>
              <dd>{poster.grade}</dd>
            </div>
            <div>
              <dt>通关耗时</dt>
              <dd className="tabular">{poster.elapsedTime.toFixed(1)}s</dd>
            </div>
            <div>
              <dt>跌落次数</dt>
              <dd className="tabular">{poster.falls}</dd>
            </div>
            <div>
              <dt>最高偏心</dt>
              <dd className="tabular">{Math.round(poster.eccentricityPeak * 100)}%</dd>
            </div>
          </dl>

          <div className="poster-btn-stack">
            <button type="button" className="btn-lacquer-primary" onClick={handleDownload}>
              下载《文房奇物志》PNG 海报
            </button>
            {hasNextLevel && (
              <button
                type="button"
                className="btn-lacquer-gold"
                onClick={() => engineRef.current?.startBuiltinLevel(currentLevelIndex + 1)}
              >
                进入下一回
              </button>
            )}
            <div className="poster-btn-row">
              <button
                type="button"
                className="btn-lacquer-ghost"
                onClick={() => engineRef.current?.restartCurrentLevel()}
              >
                重滚本回
              </button>
              <button type="button" className="btn-lacquer-ghost" onClick={onOpenWorkshop}>
                AI 一句话造案
              </button>
            </div>
            <button
              type="button"
              className="btn-text-subtle"
              onClick={() => setPhase('title')}
            >
              返回书案总卷
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
