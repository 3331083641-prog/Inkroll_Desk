import React, { useRef, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { MOUNT_CATALOG, MOUNT_LIST } from '../core/physicsConfig';
import type { GameEngine } from '../core/GameEngine';

interface TouchControlsProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
}

/**
 * Mobile Dual-Thumb Controls + Camera Yaw Swipe
 * Left: Translucent ink-silk virtual joystick
 * Right: Compact mount cycle pill, conditional Cinnabar hop, and circular ink-brush fling button
 */
export const TouchControls: React.FC<TouchControlsProps> = ({ engineRef }) => {
  const {
    isCharging,
    chargeRatio,
    activeEffects,
    activeMountId,
    inkDrawMode,
    inkResource,
    inkMax,
    inkConstructCount,
  } = useGameStore();
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number; id: number | null }>({ x: 0, y: 0, id: null });
  const swipeX = useRef<{ x: number; id: number | null }>({ x: 0, id: null });
  const maxR = 40;

  // Hide joystick/fling controls while InkDrawOverlay calligraphy canvas is active
  if (inkDrawMode) return null;

  const activeMount = MOUNT_CATALOG[activeMountId];
  const inkwellPct = Math.max(0, Math.min(100, Math.round((inkResource / Math.max(1, inkMax)) * 100)));

  const handleCycleMount = () => {
    const idx = MOUNT_LIST.findIndex((m) => m.id === activeMountId);
    const next = MOUNT_LIST[(idx + 1) % MOUNT_LIST.length];
    engineRef.current?.selectMount(next.id);
  };

  const onJoyStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (!t) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, id: t.identifier };
    updateJoy(t.clientX, t.clientY);
  };

  const onJoyMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyOrigin.current.id) {
        updateJoy(t.clientX, t.clientY);
      }
    }
  };

  const onJoyEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyOrigin.current.id) {
        joyOrigin.current.id = null;
        setKnob({ x: 0, y: 0 });
        engineRef.current?.setTouchMove(0, 0);
      }
    }
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    engineRef.current?.setTouchMove(dx / maxR, dy / maxR);
  };

  const onSwipeStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (t && swipeX.current.id === null) {
      swipeX.current = { x: t.clientX, id: t.identifier };
    }
  };

  const onSwipeMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === swipeX.current.id) {
        const dx = t.clientX - swipeX.current.x;
        swipeX.current.x = t.clientX;
        engineRef.current?.rotateCameraBy(-dx * 0.009);
      }
    }
  };

  const onSwipeEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === swipeX.current.id) {
        swipeX.current.id = null;
      }
    }
  };

  return (
    <div className="touch-layer">
      {/* Middle camera-orbit swipe zone */}
      <div
        className="touch-swipe-zone"
        onTouchStart={onSwipeStart}
        onTouchMove={onSwipeMove}
        onTouchEnd={onSwipeEnd}
      />

      {/* Left Translucent Virtual Joystick */}
      <div
        className="touch-joystick"
        onTouchStart={onJoyStart}
        onTouchMove={onJoyMove}
        onTouchEnd={onJoyEnd}
        onTouchCancel={onJoyEnd}
        aria-label="方向摇杆"
      >
        <div
          className="touch-joystick-knob"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Fling Action, 落墨 Ink-to-World Trigger & Compact Mount Toggle */}
      <div className="touch-right-pad">
        <div className="touch-top-pills">
          {inkConstructCount > 0 && (
            <button
              type="button"
              className="touch-undo-pill"
              onClick={() => engineRef.current?.undoLastInkConstruct()}
              aria-label="洗墨撤回"
            >
              ↺ 撤回
            </button>
          )}
          <button
            type="button"
            className="touch-mount-pill"
            onClick={handleCycleMount}
            aria-label="切换座驾"
          >
            <span className="mount-dot" style={{ backgroundColor: activeMount.crumbHex }} />
            <span>{activeMount.shortName}</span>
          </button>
        </div>

        {activeEffects.bouncy && (
          <button
            type="button"
            className="touch-sub-btn"
            onTouchStart={(e) => {
              e.preventDefault();
              engineRef.current?.triggerHop();
            }}
            onClick={() => engineRef.current?.triggerHop()}
          >
            印泥跃
          </button>
        )}

        <div className="touch-action-row">
          <button
            type="button"
            className={`inkwell-draw-btn touch-ink-btn ${inkResource < 20 ? 'is-low' : ''}`}
            onClick={() => engineRef.current?.toggleInkDrawMode(true)}
            aria-label="进入落墨成案画布"
          >
            <svg viewBox="0 0 100 100" className="inkwell-ring" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(245,239,226,0.2)" strokeWidth="6" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke={inkResource < 20 ? '#df4935' : '#d6a34a'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(inkwellPct / 100) * 276} 276`}
                transform="rotate(-90 50 50)"
              />
            </svg>
            <span className="inkwell-btn-char">落墨</span>
            <span className="inkwell-btn-sub tabular">墨 {inkResource}</span>
          </button>

          <button
            type="button"
            className={`ink-action-btn touch-big-btn ${isCharging ? 'charging' : ''}`}
            onTouchStart={(e) => {
              e.preventDefault();
              engineRef.current?.startCharge();
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              engineRef.current?.releaseFling();
            }}
            onTouchCancel={() => engineRef.current?.releaseFling()}
            aria-label="甩墨或蓄力发射"
          >
            <svg viewBox="0 0 100 100" className="charge-ring" aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(245,239,226,0.24)" strokeWidth="6" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="#d94430"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${chargeRatio * 276} 276`}
                transform="rotate(-90 50 50)"
              />
            </svg>
            <span className="ink-btn-char">{isCharging ? (chargeRatio >= 0.35 ? '炮' : '蓄') : '甩'}</span>
            <span className="ink-btn-sub">{isCharging ? '松手发射' : '按住甩墨'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
