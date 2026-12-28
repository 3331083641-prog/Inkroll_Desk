import React from 'react';
import { useGameStore } from '../store/gameStore';
import type { GameEngine } from '../core/GameEngine';

interface PosterModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onOpenWorkshop: () => void;
}

export const PosterModal: React.FC<PosterModalProps> = ({ engineRef, onOpenWorkshop }) => {
  const { poster, currentLevelIndex } = useGameStore();
  if (!poster) return null;

  const hasNextLevel = currentLevelIndex >= 0 && currentLevelIndex < 2;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = poster.imageDataUrl;
    a.download = `滚墨惊案_文房奇物志_${poster.title}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="modal-backdrop">
      <div className="poster-modal">
        <div className="poster-preview-col">
          <img src={poster.imageDataUrl} alt={`文房奇物志：${poster.title}`} className="poster-img" />
        </div>

        <div className="poster-actions-col">
          <div className="poster-badge">白玉玉玺通关 · AI 文物鉴定</div>
          <h2 className="poster-title">《{poster.title}》</h2>
          <p className="poster-poem">{poster.poem}</p>

          <div className="poster-stat-grid">
            <div>
              <span>评定品级</span>
              <strong>{poster.grade}</strong>
            </div>
            <div>
              <span>通关耗时</span>
              <strong>{poster.elapsedTime.toFixed(1)}s</strong>
            </div>
            <div>
              <span>跌落次数</span>
              <strong>{poster.falls}</strong>
            </div>
            <div>
              <span>最高偏心</span>
              <strong>{Math.round(poster.eccentricityPeak * 100)}%</strong>
            </div>
          </div>

          <div className="poster-btn-stack">
            <button type="button" className="scroll-cta primary" onClick={handleDownload}>
              一键下载《文房奇物志》PNG 海报
            </button>
            {hasNextLevel && (
              <button
                type="button"
                className="scroll-cta gold"
                onClick={() => engineRef.current?.startBuiltinLevel(currentLevelIndex + 1)}
              >
                挑战下一回 →
              </button>
            )}
            <div className="poster-btn-row">
              <button
                type="button"
                className="scroll-cta ghost"
                onClick={() => engineRef.current?.restartCurrentLevel()}
              >
                重滚本回
              </button>
              <button type="button" className="scroll-cta ghost" onClick={onOpenWorkshop}>
                AI 一句话造案
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
