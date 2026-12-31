import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { PROP_CATALOG, PROP_TYPE_LIST } from '../entities/PropCatalog';
import { MOUNT_CATALOG, MOUNT_LIST } from '../core/physicsConfig';
import { BUILTIN_LEVELS, type GameEngine } from '../core/GameEngine';
import { PhysicsDebugPanel } from './PhysicsDebugPanel';

interface ScrollHUDProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onOpenWorkshop: () => void;
  onOpenGuide?: () => void;
}

const CHAPTER_SHORT_NUMS = ['一回', '二回', '三回', '四回', '五回', '六回', '七回', '八回'];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ScrollHUD: React.FC<ScrollHUDProps> = ({ engineRef, onOpenWorkshop, onOpenGuide }) => {
  const {
    currentLevelIndex,
    currentLevelTitle,
    currentStageIndex,
    currentObstacleId,
    currentObstacleName,
    totalStages,
    activeAtmosphereLabel,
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
    activeTimedSec,
    activeTimedLabel,
    attachedProps,
    propCounts,
    activeEffects,
    activeMountId,
    danmaku,
    skillPopup,
    physicsDebug,
    muted,
    bgmEnabled,
    inkDrawMode,
    inkResource,
    inkMax,
    inkConstructCount,
    inkMaxConstructs,
    toggleMute,
    toggleBgm,
    togglePhysicsDebug,
    setPhase,
  } = useGameStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [mountExpanded, setMountExpanded] = useState(false);

  // Auto-fade single marginalia note after 4.2s
  const latestDanmaku = danmaku.length > 0 ? danmaku[danmaku.length - 1] : null;
  const [danmakuStage, setDanmakuStage] = useState<'hidden' | 'show' | 'fading'>('hidden');

  useEffect(() => {
    if (!latestDanmaku) {
      setDanmakuStage('hidden');
      return;
    }
    setDanmakuStage('show');
    const fadeTimer = window.setTimeout(() => setDanmakuStage('fading'), 3650);
    const hideTimer = window.setTimeout(() => setDanmakuStage('hidden'), 4200);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [latestDanmaku?.id]);

  // Auto-fade opening/checkpoint hintBanner after 4.0s (active hazards stay visible while inside)
  const [hintVisible, setHintVisible] = useState(false);
  const [hintFading, setHintFading] = useState(false);

  useEffect(() => {
    if (!hintBanner) {
      setHintVisible(false);
      setHintFading(false);
      return;
    }
    setHintVisible(true);
    setHintFading(false);
    const fadeTimer = window.setTimeout(() => setHintFading(true), 3500);
    const hideTimer = window.setTimeout(() => {
      setHintVisible(false);
      setHintFading(false);
    }, 4000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [hintBanner, currentLevelTitle]);

  // Briefly reveal mount switcher strip when pressing 1-4, then auto-collapse
  const prevMountRef = useRef(activeMountId);
  const mountAutoHideRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevMountRef.current !== activeMountId) {
      prevMountRef.current = activeMountId;
      setMountExpanded(true);
      if (mountAutoHideRef.current) window.clearTimeout(mountAutoHideRef.current);
      mountAutoHideRef.current = window.setTimeout(() => setMountExpanded(false), 2600);
    }
    return () => {
      if (mountAutoHideRef.current) window.clearTimeout(mountAutoHideRef.current);
    };
  }, [activeMountId]);

  // Build dynamic minimal trinket list (strictly ONLY attached items > 0)
  const attachedSummary = useMemo(() => {
    if (attachedProps.length === 0) return [];
    const grouped = new Map<string, { label: string; colorHex: string; count: number; hint: string }>();
    for (const item of attachedProps) {
      const def = PROP_CATALOG[item.type];
      const key = `${item.type}:${item.label}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        grouped.set(key, {
          label: item.label || def.shortName,
          colorHex: def.colorHex,
          count: 1,
          hint: def.traitBadge,
        });
      }
    }
    return Array.from(grouped.values());
  }, [attachedProps]);

  const eccPct = Math.round(eccentricity * 100);
  const inkPct = Math.round(inkRadiusRatio * 100);
  const inkwellPct = Math.max(0, Math.min(100, Math.round((inkResource / Math.max(1, inkMax)) * 100)));
  const needleDeg = -120 + eccentricity * 240;
  const speedlineOpacity = speed > 7.8 ? Math.min(0.72, (speed - 7.8) / 4.8) : 0;
  const activeMount = MOUNT_CATALOG[activeMountId];
  const shortEnvLabel = activeAtmosphereLabel ? activeAtmosphereLabel.split(' · ')[0] : '';
  const hasStageProgress = Boolean(currentObstacleName || currentObstacleId);

  const activeHazardText = nearLowGate
    ? '前方紫檀矮门净高 1.35m · 短按 Space 轻甩瘦身钻过'
    : inMagneticField
      ? '玄磁吸附生效 · 稳抓青铜尺窄轨，留意裁纸刀摆锤'
      : inWindZone
        ? activeEffects.buoyant
          ? '宣纸鹤乘风浮空 · 稳住方向滑翔登台'
          : '强风区 · 侧风粘铜钱压重，香炉热风需裹纸鹤起飞'
        : '';

  const whisperText = activeHazardText || (hintVisible ? hintBanner : '');
  const whisperIsHazard = Boolean(activeHazardText);

  const handleToggleMute = () => {
    toggleMute();
    engineRef.current?.sound.setMuted(!muted);
  };

  const handleToggleBgm = () => {
    toggleBgm();
    engineRef.current?.sound.setBgmEnabled(!bgmEnabled);
  };

  const handleSelectLevel = (idx: number) => {
    setDrawerOpen(false);
    engineRef.current?.startBuiltinLevel(idx);
  };

  const handleOpenWorkshopFromDrawer = () => {
    setDrawerOpen(false);
    onOpenWorkshop();
  };

  const handleToggleMountMenu = () => {
    if (mountAutoHideRef.current) {
      window.clearTimeout(mountAutoHideRef.current);
      mountAutoHideRef.current = null;
    }
    setMountExpanded((v) => !v);
  };

  return (
    <div className="hud-layer">
      {/* Subtle Song Ink-Brush Speedlines at High Rolling Speeds */}
      {speedlineOpacity > 0.02 && (
        <div
          className="ink-speedlines-overlay"
          style={{ opacity: speedlineOpacity }}
          aria-hidden="true"
        />
      )}

      {/* Brief Vermilion Stamp Callout (suppressed for 一笔成案 since InkDrawOverlay renders the enriched ink-seal-flash) */}
      {skillPopup && !skillPopup.title.startsWith('一笔成案') && (
        <div key={skillPopup.id} className="skill-stamp-popup" aria-live="polite">
          <span className="skill-stamp-seal">{skillPopup.stamp}</span>
          <div className="skill-stamp-body">
            <strong>{skillPopup.title}</strong>
            <small>{skillPopup.sub}</small>
          </div>
        </div>
      )}

      {/* Top-Left: Single Ultra-Clean Silk Pill + Collapsible ☰ 案卷 Drawer + On-Demand F2 Debug */}
      {!inkDrawMode && (
      <div className="hud-top-left">
        <div className="hud-silk-pill">
          <span className="hud-chapter-name">{currentLevelTitle}</span>
          <span className="hud-sep" aria-hidden="true">
            ·
          </span>
          <span className="hud-timer tabular" title={`通关计时 · 跌落 ${falls} 次`}>
            {formatClock(elapsedTime)}
          </span>
          <span className="hud-ink-meter" title={`墨芯体积 ${inkPct}% · 跌落 ${falls} 次`}>
            <span className="hud-ink-fill" style={{ width: `${inkPct}%` }} />
          </span>
          <button
            type="button"
            className={`hud-menu-trigger ${drawerOpen ? 'is-open' : ''}`}
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            aria-label="打开案卷菜单"
          >
            <span aria-hidden="true">☰</span>
            <span>案卷</span>
          </button>
        </div>

        {/* Unobtrusive Minimal Song Stage Progress & Environment Badge */}
        {(hasStageProgress || shortEnvLabel) && (
          <div
            className="hud-stage-badge"
            title={`${currentObstacleId ? `${currentObstacleId} · ` : ''}${currentObstacleName || currentLevelTitle}${activeAtmosphereLabel ? `（${activeAtmosphereLabel}）` : ''}`}
          >
            {hasStageProgress && (
              <>
                <span className="hud-stage-count tabular">
                  机枢 {Math.max(1, currentStageIndex)}/{Math.max(1, totalStages)}
                </span>
                {currentObstacleName && (
                  <>
                    <span className="hud-sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="hud-stage-name">{currentObstacleName}</span>
                  </>
                )}
              </>
            )}
            {shortEnvLabel && (
              <span className="hud-env-tag">{shortEnvLabel}</span>
            )}
          </div>
        )}

        {/* Collapsible 案卷 Drawer */}
        {drawerOpen && (
          <nav className="hud-drawer" aria-label="案卷菜单">
            <div className="hud-drawer-group">
              <div className="hud-drawer-section-head">
                <span>切换章节（{BUILTIN_LEVELS.length}回）</span>
                <span className="hud-drawer-active-ch">
                  {currentLevelIndex >= 0 && BUILTIN_LEVELS[currentLevelIndex]
                    ? BUILTIN_LEVELS[currentLevelIndex].title.split(' · ')[1] || BUILTIN_LEVELS[currentLevelIndex].title
                    : 'AI 定制案'}
                </span>
              </div>
              <div
                className={`hud-segmented ${BUILTIN_LEVELS.length > 4 ? 'is-grid-8' : ''}`}
                role="tablist"
                aria-label="切换章节"
              >
                {BUILTIN_LEVELS.map((lv, idx) => {
                  const shortNum = CHAPTER_SHORT_NUMS[idx] ?? `${idx + 1}回`;
                  const shortName = lv.title.split(' · ')[1] ?? '';
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      role="tab"
                      aria-selected={currentLevelIndex === idx}
                      title={`${lv.title}${lv.subtitle ? ` — ${lv.subtitle}` : ''}`}
                      className={`hud-seg-item ${currentLevelIndex === idx ? 'is-active' : ''}`}
                      onClick={() => handleSelectLevel(idx)}
                    >
                      <span className="hud-seg-num">{shortNum}</span>
                      {shortName && <span className="hud-seg-sub">{shortName.slice(0, 2)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hud-drawer-list">
              {onOpenGuide && (
                <button
                  type="button"
                  className="hud-drawer-row"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenGuide();
                  }}
                >
                  <span>百廿机枢图鉴 (120)</span>
                  <span className="hud-row-meta">图鉴</span>
                </button>
              )}
              <button
                type="button"
                className="hud-drawer-row is-gold"
                onClick={handleOpenWorkshopFromDrawer}
              >
                <span>AI 一句话造案</span>
                <span className="hud-row-meta">工坊</span>
              </button>
              <button
                type="button"
                className="hud-drawer-row"
                onClick={() => {
                  setDrawerOpen(false);
                  engineRef.current?.respawnAtCheckpoint();
                }}
              >
                <span>复位检查点</span>
                <span className="hud-row-meta">R</span>
              </button>
              <button type="button" className="hud-drawer-row" onClick={handleToggleMute}>
                <span>游戏音效</span>
                <span className={`hud-row-state ${!muted ? 'on' : ''}`}>
                  {muted ? '静音' : '有声'}
                </span>
              </button>
              <button type="button" className="hud-drawer-row" onClick={handleToggleBgm}>
                <span>古风琴乐</span>
                <span className={`hud-row-state ${bgmEnabled ? 'on' : ''}`}>
                  {bgmEnabled ? '乐起' : '乐止'}
                </span>
              </button>
              <button
                type="button"
                className="hud-drawer-row"
                onClick={() => setControlsOpen((v) => !v)}
              >
                <span>操控说明</span>
                <span className="hud-row-meta">{controlsOpen ? '收起' : '展开'}</span>
              </button>
              {controlsOpen && (
                <div className="hud-controls-sheet">
                  <div>WASD 滚动 · S 倒踩急刹</div>
                  <div>Space 短按瘦身 / 长按炮弹</div>
                  <div>E 落墨成案 · Z 洗墨撤回 (+75%墨)</div>
                  <div>1–4 切换座驾 · Q / 右键拖动 / Shift+Q/E 视角</div>
                  <div>R 复位 · Esc 暂停 · F2/Tab 调参</div>
                </div>
              )}
              <button
                type="button"
                className="hud-drawer-row"
                onClick={() => {
                  togglePhysicsDebug();
                  setDrawerOpen(false);
                }}
              >
                <span>物理调试 & 调参</span>
                <span className={`hud-row-state ${physicsDebug ? 'on' : ''}`}>
                  {physicsDebug ? '已开' : 'F2/Tab'}
                </span>
              </button>
              <button
                type="button"
                className="hud-drawer-row"
                onClick={() => {
                  setDrawerOpen(false);
                  setPhase('paused');
                }}
              >
                <span>案头暂停</span>
                <span className="hud-row-meta">Esc</span>
              </button>
              <button
                type="button"
                className="hud-drawer-row"
                onClick={() => {
                  setDrawerOpen(false);
                  setPhase('title');
                }}
              >
                <span>返回书案总卷</span>
                <span className="hud-row-meta">主页</span>
              </button>
            </div>
          </nav>
        )}

        {/* Physics Debug Panel: Completely hidden by default until F2/Tab or drawer toggle */}
        <PhysicsDebugPanel engineRef={engineRef} />
      </div>
      )}

      {/* Top-Right: At most ONE semi-transparent vermilion marginalia note, auto-fades after 4.2s */}
      {!inkDrawMode && latestDanmaku && danmakuStage !== 'hidden' && (
        <div
          key={latestDanmaku.id}
          className={`hud-marginalia mood-${latestDanmaku.mood} ${danmakuStage === 'fading' ? 'is-fading' : ''}`}
          aria-live="polite"
        >
          <span className="marginalia-label">案灵朱批</span>
          <p className="marginalia-copy">{latestDanmaku.text}</p>
        </div>
      )}

      {/* Bottom-Center: Minimal Timed Puzzle Countdown Badge + Slim 1-line translucent whisper */}
      {!inkDrawMode && activeTimedSec !== null && activeTimedSec > 0 && (
        <div
          className={`hud-timed-pill ${activeTimedSec <= 2.0 ? 'is-urgent' : ''}`}
          role="timer"
          aria-live="polite"
        >
          <span className="hud-timed-dot" aria-hidden="true" />
          <span>{activeTimedLabel || '限时机关'}</span>
          <strong className="tabular">{activeTimedSec.toFixed(1)}s</strong>
        </div>
      )}

      {!inkDrawMode && whisperText && (
        <div
          className={`hud-whisper ${whisperIsHazard ? (nearLowGate ? 'is-warn' : 'is-hazard') : ''} ${!whisperIsHazard && hintFading ? 'is-fading' : ''}`}
          role="status"
        >
          {whisperText}
        </div>
      )}

      {/* Bottom-Left: Refined Song Compass Dial + Dynamic Attached-Only Trinket Strip */}
      {!inkDrawMode && (
      <div className="hud-bottom-left">
        {legendOpen && (
          <div className="compass-legend-popover" role="dialog" aria-label="六大文房奇物图鉴">
            <div className="popover-head">
              <strong>文房奇物特性</strong>
              <button
                type="button"
                className="popover-close"
                onClick={() => setLegendOpen(false)}
                aria-label="关闭"
              >
                ✕
              </button>
            </div>
            <ul>
              {PROP_TYPE_LIST.map((type) => {
                const def = PROP_CATALOG[type];
                const cnt = propCounts[type];
                return (
                  <li key={type}>
                    <span className="trinket-dot" style={{ backgroundColor: def.colorHex }} />
                    <span className="popover-name">{def.name}</span>
                    <span className="popover-trait">{def.traitBadge}</span>
                    {cnt > 0 && <strong className="popover-cnt tabular">×{cnt}</strong>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <button
          type="button"
          className={`compass-dial ${eccPct > 60 ? 'is-danger' : ''}`}
          onClick={() => setLegendOpen((v) => !v)}
          aria-expanded={legendOpen}
          title="偏心率罗盘（点击查看六大文房奇物说明）"
        >
          <svg viewBox="0 0 100 100" className="compass-svg" aria-hidden="true">
            <circle cx="50" cy="50" r="45" fill="rgba(22,18,15,0.78)" stroke="rgba(216,162,68,0.62)" strokeWidth="2.5" />
            <circle cx="50" cy="50" r="37" fill="none" stroke="rgba(140,176,178,0.42)" strokeWidth="1.2" strokeDasharray="3 3" />
            <line x1="50" y1="9" x2="50" y2="17" stroke="rgba(245,239,226,0.55)" strokeWidth="1.8" />
            <line x1="91" y1="50" x2="83" y2="50" stroke="rgba(245,239,226,0.55)" strokeWidth="1.8" />
            <line x1="9" y1="50" x2="17" y2="50" stroke="rgba(245,239,226,0.55)" strokeWidth="1.8" />
            <g transform={`rotate(${needleDeg} 50 50)`}>
              <polygon points="50,16 53.5,52 50,59 46.5,52" fill="#d94430" />
              <circle cx="50" cy="50" r="4.5" fill="#f5efe2" />
            </g>
          </svg>
          <span className="compass-readout tabular">
            {eccPct}%
          </span>
        </button>

        {/* Dynamic Minimal Trinket Strip: ZERO empty slots when nothing is attached */}
        {attachedSummary.length > 0 && (
          <div className="trinket-strip" aria-label="当前粘附奇物">
            {attachedSummary.map((item) => (
              <span
                key={`${item.label}-${item.colorHex}`}
                className="trinket-pill"
                title={`${item.label}：${item.hint}`}
              >
                <span className="trinket-dot" style={{ backgroundColor: item.colorHex }} />
                <span>{item.label}</span>
                <strong className="tabular">{item.count}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Bottom-Right (Desktop): Collapsible Mount Pill + Inkwell/落墨 + Circular 甩 Button */}
      {!inkDrawMode && (
      <div className="hud-bottom-right desktop-only">
        <div className="mount-cluster">
          {mountExpanded && (
            <div className="mount-switcher-bar" role="radiogroup" aria-label="切换座驾">
              {MOUNT_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={activeMountId === m.id}
                  className={`mount-option ${activeMountId === m.id ? 'is-active' : ''}`}
                  onClick={() => {
                    engineRef.current?.selectMount(m.id);
                    setMountExpanded(false);
                  }}
                  title={`${m.name}：${m.desc}`}
                >
                  <span className="mount-key">{m.keyNum}</span>
                  <span>{m.shortName}</span>
                </button>
              ))}
            </div>
          )}

          <div className="hud-right-pill-row">
            {inkConstructCount > 0 && !inkDrawMode && (
              <button
                type="button"
                className="ink-undo-pill"
                onClick={() => engineRef.current?.undoLastInkConstruct()}
                title="洗墨撤回最新造物并返还 75% 墨量 (Z)"
              >
                <span>↺ 撤回</span>
                <span className="ink-undo-key">Z</span>
              </button>
            )}

            <button
              type="button"
              className={`mount-pill-toggle ${mountExpanded ? 'is-open' : ''}`}
              onClick={handleToggleMountMenu}
              aria-expanded={mountExpanded}
              title="点击展开或按数字键 1–4 切换座驾"
            >
              <span className="mount-dot" style={{ backgroundColor: activeMount.crumbHex }} />
              <span>座驾 · {activeMount.shortName}</span>
            </button>
          </div>
        </div>

        <div className="hud-action-pair">
          {/* Iconic Inkwell Gauge + 「落墨」 Button */}
          <button
            type="button"
            className={`inkwell-draw-btn ${inkDrawMode ? 'is-active' : ''} ${inkResource < 20 ? 'is-low' : ''}`}
            onClick={() => engineRef.current?.toggleInkDrawMode()}
            aria-pressed={inkDrawMode}
            title={`一笔成案 · 落墨造物 (E) — 当前墨量 ${inkResource}/${inkMax}，已造 ${inkConstructCount}/${inkMaxConstructs}`}
          >
            <svg viewBox="0 0 100 100" className="inkwell-ring" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(245,239,226,0.18)" strokeWidth="5.5" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke={inkResource < 20 ? '#df4935' : '#d6a34a'}
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={`${(inkwellPct / 100) * 276} 276`}
                transform="rotate(-90 50 50)"
              />
            </svg>
            <span className="inkwell-btn-char">落墨</span>
            <span className="inkwell-btn-sub tabular">
              墨 {inkResource} · E
            </span>
            {inkConstructCount > 0 && (
              <span className="inkwell-count-dot tabular" title={`已造 ${inkConstructCount}/${inkMaxConstructs} 件墨物`}>
                {inkConstructCount}/{inkMaxConstructs}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`ink-action-btn ${isCharging ? 'charging' : ''}`}
            onMouseDown={() => engineRef.current?.startCharge()}
            onMouseUp={() => engineRef.current?.releaseFling()}
            onMouseLeave={() => {
              if (isCharging) engineRef.current?.releaseFling();
            }}
            title="短按甩外层杂物瘦身 / 长按蓄力发射炮弹 (Space)"
          >
            <svg viewBox="0 0 100 100" className="charge-ring" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(245,239,226,0.22)" strokeWidth="5.5" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="#d94430"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={`${chargeRatio * 276} 276`}
                transform="rotate(-90 50 50)"
              />
            </svg>
            <span className="ink-btn-char">
              {isCharging ? (chargeRatio >= 0.38 ? '炮' : '蓄') : '甩'}
            </span>
            <span className="ink-btn-sub tabular">
              {isCharging ? `${Math.round(chargeRatio * 100)}%` : 'Space'}
            </span>
          </button>
        </div>
      </div>
      )}
    </div>
  );
};
