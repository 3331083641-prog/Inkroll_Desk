import React, { useRef, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import type { GameEngine } from '../core/GameEngine';

interface TouchControlsProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
}

/**
 * Mobile Dual-Thumb Xuan-Paper Controls + Swipe Camera Yaw
 * Left: Translucent Xuan-paper virtual joystick
 * Right: Large ink-splash charge/fling button + Cinnabar hop & quick camera turn
 * Center/Top swipe zone: smooth finger-drag camera yaw rotation
 */
export const TouchControls: React.FC<TouchControlsProps> = ({ engineRef }) => {
  const { isCharging, chargeRatio, activeEffects } = useGameStore();
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number; id: number | null }>({ x: 0, y: 0, id: null });
  const swipeX = useRef<{ x: number; id: number | null }>({ x: 0, id: null });
  const maxR = 44;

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
      {/* Invisible middle camera-orbit swipe zone */}
      <div
        className="touch-swipe-zone"
        onTouchStart={onSwipeStart}
        onTouchMove={onSwipeMove}
        onTouchEnd={onSwipeEnd}
      />

      {/* Left Translucent Xuan-Paper Virtual Joystick */}
      <div
        className="touch-joystick"
        onTouchStart={onJoyStart}
        onTouchMove={onJoyMove}
        onTouchEnd={onJoyEnd}
        onTouchCancel={onJoyEnd}
      >
        <div
          className="touch-joystick-knob"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Big Centrifugal Fling Button & Cinnabar Hop */}
      <div className="touch-right-pad">
        {activeEffects.bouncy && (
          <button
            type="button"
            className="touch-sub-btn"
            onTouchStart={(e) => {
              e.preventDefault();
              engineRef.current?.triggerHop();
            }}
          >
            印泥跃
          </button>
        )}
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
        >
          <svg viewBox="0 0 100 100" className="charge-ring">
            <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(242,234,216,0.28)" strokeWidth="7" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#c83e2b"
              strokeWidth="7"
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
  );
};
