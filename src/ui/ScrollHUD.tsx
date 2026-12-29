import React from 'react';
import { useGameStore } from '../store/gameStore';
import { PROP_CATALOG, PROP_TYPE_LIST } from '../entities/PropCatalog';
import { MOUNT_LIST } from '../core/physicsConfig';
import type { GameEngine } from '../core/GameEngine';
import { PhysicsDebugPanel } from './PhysicsDebugPanel';

interface ScrollHUDProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onOpenWorkshop: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export const ScrollHUD: React.FC<ScrollHUDProps> = ({ engineRef, onOpenWorkshop }) => {
  const {
    currentLevelIndex,
    currentLevelTitle,
    elapsedTime,
    falls,
    inkRadiusRatio,
    eccentricity,
    speed,
    chargeRatio,
    isCharging,
    nearLowGate,
    inWindZone,
    inMagneticField,
    hintBanner,
    propCounts,
    activeEffects,
    activeMountId,
    danmaku,
    skillPopup,
    muted,
    bgmEnabled,
    toggleMute,
    toggleBgm,
    setPhase,
  } = useGameStore();

  const eccPct = Math.round(eccentricity * 100);
  const inkPct = Math.round(inkRadiusRatio * 100);
  const needleDeg = -120 + eccentricity * 240;
  const speedlineOpacity = speed > 7.6 ? Math.min(0.78, (speed - 7.6) / 4.8) : 0;

  const handleToggleMute = () => {
    toggleMute();
    engineRef.current?.sound.setMuted(!muted);
  };

  const handleToggleBgm = () => {
    toggleBgm();
    engineRef.current?.sound.setBgmEnabled(!bgmEnabled);
  };

  const handleSelectLevel = (idx: number) => {
    engineRef.current?.startBuiltinLevel(idx);
  };

  return (
    <div className="hud-layer">
      {/* Dynamic Song Ink-Brush Speedlines Overlay at High Rolling / Gliding Speeds */}
      {speedlineOpacity > 0.02 && (
        <div className="ink-speedlines-overlay" style={{ opacity: speedlineOpacity }} aria-hidden="true" />
      )}

      {/* Arcade Vermilion Stamp Skill Callout Pop (inspired by Rolly momentum feedback) */}
      {skillPopup && (
        <div key={skillPopup.id} className="skill-stamp-popup" aria-live="polite">
          <span className="skill-stamp-seal">{skillPopup.stamp}</span>
          <div className="skill-stamp-body">
            <strong>{skillPopup.title}</strong>
            <small>{skillPopup.sub}</small>
          </div>
        </div>
      )}

      {/* Top-Left: Song Silk Scroll Level Banner & Controls */}
      <div className="hud-top-left">
        <div className="scroll-banner">
          <div className="scroll-roller" />
          <div className="scroll-body">
            <div className="scroll-title">{currentLevelTitle}</div>
            <div className="scroll-metrics">
              <span className="metric-pill">⏱ {formatTime(elapsedTime)}</span>
              <span className="metric-pill">跌落 {falls}</span>
              <span className="metric-pill" title="生松烟墨团核心体积">
                墨芯 {inkPct}%
                <span className="ink-bar">
                  <span className="ink-bar-fill" style={{ width: `${inkPct}%` }} />
                </span>
              </span>
            </div>
          </div>
          <div className="scroll-roller" />
        </div>

        <div className="hud-quick-bar">
          {['一回', '二回', '三回'].map((label, idx) => (
            <button
              key={label}
              type="button"
              className={`mini-btn ${currentLevelIndex === idx ? 'active' : ''}`}
              onClick={() => handleSelectLevel(idx)}
            >
              {label}
            </button>
          ))}
          <button type="button" className="mini-btn accent" onClick={onOpenWorkshop}>
            AI造案
          </button>
          <button
            type="button"
            className="mini-btn"
            onClick={() => engineRef.current?.respawnAtCheckpoint()}
            title="秒回检查点 (R)"
          >
            复位
          </button>
          <button type="button" className="mini-btn" onClick={handleToggleMute} title="总音效开关">
            {muted ? '静音' : '有声'}
          </button>
          <button type="button" className="mini-btn" onClick={handleToggleBgm} title="古风 BGM 开关">
            {bgmEnabled ? '乐起' : '乐止'}
          </button>
          <button type="button" className="mini-btn" onClick={() => setPhase('paused')} title="暂停 (Esc)">
            暂停
          </button>
        </div>

        {/* Built-in Collapsible F2 Physics Debug Panel */}
        <PhysicsDebugPanel engineRef={engineRef} />
      </div>

      {/* Top-Right: AI Anling Cinnabar Marginalia Commentary (朱批弹幕) */}
      <div className="hud-top-right">
        <div className="danmaku-stack">
          {danmaku.map((item) => (
            <div key={item.id} className={`cinnabar-scroll mood-${item.mood}`}>
              <div className="cinnabar-tag">案灵朱批</div>
              <div className="cinnabar-text">{item.text}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Contextual Hint Banner */}
      {(hintBanner || nearLowGate || inWindZone || inMagneticField) && (
        <div className={`hud-hint-banner ${nearLowGate ? 'warn' : ''}`}>
          {nearLowGate
            ? '⚠ 前方紫檀矮门净高 1.35m！若卡门请短按 Space / 甩墨键瘦身钻过'
            : inMagneticField
              ? '🧲 玄磁吸附生效中！青铜尺窄轨稳稳抓地，注意躲避裁纸刀摆锤'
              : inWindZone
                ? activeEffects.buoyant
                  ? '🌬 宣纸鹤乘风浮空生效！稳住方向滑翔登台'
                  : '🌬 强风区域！侧风需粘铜钱压重，香炉热风需甩钱裹纸鹤起飞'
                : hintBanner}
        </div>
      )}

      {/* Bottom-Left: Eccentricity Compass Gauge & 6 Stationery Trinket Slots */}
      <div className="hud-bottom-left">
        <div className="compass-card" title="复合刚体偏心率仪">
          <svg viewBox="0 0 100 100" className="compass-svg">
            <circle cx="50" cy="50" r="45" fill="#f5edd9" stroke="#4b3222" strokeWidth="3.5" />
            <circle cx="50" cy="50" r="39" fill="none" stroke="#8faeb2" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="50" y1="9" x2="50" y2="18" stroke="#4b3222" strokeWidth="2" />
            <line x1="91" y1="50" x2="82" y2="50" stroke="#4b3222" strokeWidth="2" />
            <line x1="9" y1="50" x2="18" y2="50" stroke="#4b3222" strokeWidth="2" />
            <line x1="50" y1="91" x2="50" y2="82" stroke="#4b3222" strokeWidth="2" />
            <g transform={`rotate(${needleDeg} 50 50)`}>
              <polygon points="50,15 54,52 50,60 46,52" fill="#c83e2b" />
              <circle cx="50" cy="50" r="5" fill="#2c1d14" />
            </g>
          </svg>
          <div className="compass-label">
            <span>偏心</span>
            <strong className={eccPct > 60 ? 'danger' : ''}>{eccPct}%</strong>
          </div>
        </div>

        <div className="trinket-grid">
          {PROP_TYPE_LIST.map((type) => {
            const def = PROP_CATALOG[type];
            const cnt = propCounts[type];
            return (
              <div
                key={type}
                className={`trinket-slot ${cnt > 0 ? 'has-item' : ''}`}
                title={`${def.name}：${def.traitBadge}`}
              >
                <span className="trinket-dot" style={{ backgroundColor: def.colorHex }} />
                <span className="trinket-name">{def.shortName}</span>
                <span className="trinket-count">{cnt}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom-Right: Switchable Rolling Mounts [1-4], Charge Fling Button & Controls Legend */}
      <div className="hud-bottom-right desktop-only">
        <div className="mount-switcher-bar" title="按数字键 1-4 随时切换脚下座驾（不同转向速率与碎屑特效）">
          {MOUNT_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mount-chip ${activeMountId === m.id ? 'active' : ''}`}
              onClick={() => engineRef.current?.selectMount(m.id)}
              title={`${m.name}：${m.desc}`}
            >
              <span className="mount-key">{m.keyNum}</span>
              <span>{m.shortName}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`ink-action-btn ${isCharging ? 'charging' : ''}`}
          onMouseDown={() => engineRef.current?.startCharge()}
          onMouseUp={() => engineRef.current?.releaseFling()}
          onMouseLeave={() => {
            if (isCharging) engineRef.current?.releaseFling();
          }}
          title="短按甩外层杂物瘦身 / 长按蓄力发射重物炮弹 (Space)"
        >
          <svg viewBox="0 0 100 100" className="charge-ring">
            <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(242,234,216,0.28)" strokeWidth="6" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#c83e2b"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${chargeRatio * 276} 276`}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <span className="ink-btn-char">{isCharging ? (chargeRatio >= 0.38 ? '炮' : '蓄') : '甩'}</span>
          <span className="ink-btn-sub">{isCharging ? `${Math.round(chargeRatio * 100)}%` : 'SPACE'}</span>
        </button>

        <div className="pc-legend">
          <span>WASD 滚动 · S 倒踩急刹</span>
          <span>1-4 换座驾</span>
          <span>Space 短甩瘦身 / 长蓄炮弹</span>
          <span>Q/E/右键 视角 · F2/Tab 调参</span>
        </div>
      </div>
    </div>
  );
};
