import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getStroke } from 'perfect-freehand';
import { useGameStore } from '../store/gameStore';
import {
  INK_CONSTRUCT_KINDS,
  INK_CONSTRUCT_META,
  type InkConstructKind,
  type InkIntentResult,
  type InkStrokePoint2D,
} from '../ai/inkStrokeRecognizer';
import type { GameEngine } from '../core/GameEngine';

interface InkDrawOverlayProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
}

interface CanvasRawPoint {
  px: number;
  py: number;
  nx: number;
  ny: number;
  pressure: number;
  t: number;
}

interface SealFlashState {
  id: number;
  glyph: string;
  title: string;
  subtitle: string;
  accentColor: string;
  cost: number;
  engineMode: 'local_ai' | 'cloud_llm';
}

const FREEHAND_OPTIONS = {
  size: 16,
  thinning: 0.62,
  smoothing: 0.56,
  streamline: 0.52,
  easing: (t: number) => t,
  start: {
    taper: 22,
    cap: true,
  },
  end: {
    taper: 28,
    cap: true,
  },
  simulatePressure: true,
};

function traceFreehandPolygon(ctx: CanvasRenderingContext2D, outline: number[][]): void {
  if (outline.length < 2) return;
  ctx.beginPath();
  const [x0, y0] = outline[0];
  ctx.moveTo(x0, y0);
  for (let i = 0; i < outline.length; i++) {
    const [cx, cy] = outline[i];
    const [nx, ny] = outline[(i + 1) % outline.length];
    const mx = (cx + nx) * 0.5;
    const my = (cy + ny) * 0.5;
    ctx.quadraticCurveTo(cx, cy, mx, my);
  }
  ctx.closePath();
}

export const InkDrawOverlay: React.FC<InkDrawOverlayProps> = ({ engineRef }) => {
  const {
    phase,
    inkDrawMode,
    inkResource,
    inkMax,
    inkConstructCount,
    inkMaxConstructs,
    inkForcedKind,
    inkEngineMode,
    setInkForcedKind,
  } = useGameStore();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<CanvasRawPoint[]>([]);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPreviewMsRef = useRef<number>(0);
  const sealSeqRef = useRef<number>(1);

  const [isDrawing, setIsDrawing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [stayInMode, setStayInMode] = useState(false);
  const [livePreview, setLivePreview] = useState<InkIntentResult | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [errorToast, setErrorToast] = useState<string>('');
  const [sealFlash, setSealFlash] = useState<SealFlashState | null>(null);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const renderBrushStroke = useCallback(
    (pts: CanvasRawPoint[], intent: InkIntentResult | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (pts.length === 0) {
        ctx.restore();
        return;
      }

      const activeKind = intent?.kind ?? inkForcedKind;
      const accent = activeKind ? INK_CONSTRUCT_META[activeKind].glowColor : '#d6a34a';
      const invalid = intent ? !intent.valid || intent.inkCost > inkResource : false;

      if (pts.length === 1) {
        // Initial brush blot
        const p = pts[0];
        const grad = ctx.createRadialGradient(p.px, p.py, 2, p.px, p.py, 15);
        grad.addColorStop(0, 'rgba(18, 15, 13, 0.92)');
        grad.addColorStop(0.55, invalid ? 'rgba(201, 58, 39, 0.45)' : 'rgba(26, 22, 19, 0.52)');
        grad.addColorStop(1, 'rgba(26, 22, 19, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.px, p.py, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const strokeInput = pts.map((p) => [p.px, p.py, p.pressure]);
      const outerOutline = getStroke(strokeInput, {
        ...FREEHAND_OPTIONS,
        size: 24,
        thinning: 0.52,
      });
      const coreOutline = getStroke(strokeInput, FREEHAND_OPTIONS);

      // 1. Translucent wet Xuan-paper ink-bleed halo
      ctx.save();
      ctx.shadowColor = invalid ? 'rgba(223, 73, 53, 0.72)' : accent;
      ctx.shadowBlur = 16;
      traceFreehandPolygon(ctx, outerOutline);
      ctx.fillStyle = invalid ? 'rgba(145, 32, 22, 0.26)' : 'rgba(24, 20, 17, 0.34)';
      ctx.fill();
      ctx.restore();

      // 2. Pine-soot ink calligraphy core
      traceFreehandPolygon(ctx, coreOutline);
      ctx.fillStyle = invalid ? 'rgba(124, 28, 20, 0.92)' : 'rgba(16, 14, 13, 0.93)';
      ctx.fill();

      // 3. Delicate gilded / cinnabar rim gleam
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = invalid ? 'rgba(255, 128, 102, 0.85)' : `${accent}cc`;
      ctx.stroke();

      // 4. Subtle brush tip cinnabar bead
      const tail = pts[pts.length - 1];
      ctx.beginPath();
      ctx.arc(tail.px, tail.py, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = invalid ? '#ff6448' : '#df4935';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff5e0';
      ctx.stroke();

      ctx.restore();
    },
    [inkForcedKind, inkResource]
  );

  // Keep canvas DPR-sharp when open or resized
  useEffect(() => {
    if (!(phase === 'playing' && inkDrawMode)) return;
    const syncSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      if (pointsRef.current.length > 0) {
        renderBrushStroke(pointsRef.current, livePreview);
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [phase, inkDrawMode, livePreview, renderBrushStroke]);

  // Reset transient stroke state when leaving draw mode
  useEffect(() => {
    if (!inkDrawMode) {
      pointsRef.current = [];
      activePointerIdRef.current = null;
      setIsDrawing(false);
      setLivePreview(null);
      setErrorToast('');
      clearCanvas();
      engineRef.current?.clearInkStrokePreview();
    }
  }, [inkDrawMode, clearCanvas, engineRef]);

  // Auto-fade error toast
  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(''), 2600);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  // Auto-clear seal flash
  useEffect(() => {
    if (!sealFlash) return;
    const t = window.setTimeout(() => setSealFlash(null), 1500);
    return () => window.clearTimeout(t);
  }, [sealFlash]);

  const toNormPoints = (pts: CanvasRawPoint[]): InkStrokePoint2D[] =>
    pts.map((p) => ({ x: p.nx, y: p.ny, pressure: p.pressure, t: p.t }));

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (committing) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;

    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const nx = rect.width > 0 ? px / rect.width : 0.5;
    const ny = rect.height > 0 ? py / rect.height : 0.5;

    const first: CanvasRawPoint = {
      px,
      py,
      nx,
      ny,
      pressure: e.pressure > 0 ? e.pressure : 0.55,
      t: performance.now(),
    };
    pointsRef.current = [first];
    setCursorPos({ x: px, y: py });
    setErrorToast('');
    setLivePreview(null);
    setIsDrawing(true);
    renderBrushStroke(pointsRef.current, null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    setCursorPos({ x: px, y: py });

    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();

    const pts = pointsRef.current;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(px - prev.px, py - prev.py) < 3.5) return;

    const nx = rect.width > 0 ? px / rect.width : 0.5;
    const ny = rect.height > 0 ? py / rect.height : 0.5;
    const nextPt: CanvasRawPoint = {
      px,
      py,
      nx,
      ny,
      pressure: e.pressure > 0 ? e.pressure : 0.55,
      t: performance.now(),
    };
    pts.push(nextPt);

    let intent = livePreview;
    const now = performance.now();
    if (pts.length >= 4 && now - lastPreviewMsRef.current >= 42) {
      lastPreviewMsRef.current = now;
      intent = engineRef.current?.previewInkStroke(toNormPoints(pts), inkForcedKind) ?? null;
      setLivePreview(intent);
    }

    renderBrushStroke(pts, intent);
  };

  const finishStroke = async (pointerId: number, cancelled: boolean) => {
    if (activePointerIdRef.current !== pointerId) return;
    activePointerIdRef.current = null;
    setIsDrawing(false);

    const pts = [...pointsRef.current];
    pointsRef.current = [];
    clearCanvas();

    if (cancelled || pts.length < 3) {
      setLivePreview(null);
      engineRef.current?.clearInkStrokePreview();
      if (!cancelled && pts.length > 0) {
        setErrorToast('笔迹过短，请在案面上拖曳画出完整笔势');
      }
      return;
    }

    setCommitting(true);
    try {
      const res = await engineRef.current?.commitInkStroke(toNormPoints(pts), inkForcedKind);
      setLivePreview(null);
      if (!res) {
        setErrorToast('未能识别笔意，请调整角度再落一笔');
        return;
      }
      if (!res.valid) {
        setErrorToast(res.invalidReason || '当前墨量不足或笔迹越界');
        return;
      }
      const meta = INK_CONSTRUCT_META[res.kind];
      setSealFlash({
        id: sealSeqRef.current++,
        glyph: meta.sealGlyph,
        title: res.title || meta.name,
        subtitle: `${res.engineMode === 'cloud_llm' ? '云端大模型识墨' : '本地水墨意图引擎'} · 耗墨 ${res.inkCost}`,
        accentColor: meta.glowColor,
        cost: res.inkCost,
        engineMode: res.engineMode,
      });

      if (!stayInMode) {
        engineRef.current?.toggleInkDrawMode(false);
      }
    } finally {
      setCommitting(false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    void finishStroke(e.pointerId, false);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    void finishStroke(e.pointerId, true);
  };

  // Re-run preview if forcedKind changes while a stroke is active
  const handleSelectKind = (kind: InkConstructKind | null) => {
    setInkForcedKind(kind);
    if (pointsRef.current.length >= 4) {
      const updated = engineRef.current?.previewInkStroke(toNormPoints(pointsRef.current), kind) ?? null;
      setLivePreview(updated);
      renderBrushStroke(pointsRef.current, updated);
    }
  };

  const showOverlay = phase === 'playing' && inkDrawMode;
  const inkPct = Math.max(0, Math.min(100, Math.round((inkResource / Math.max(1, inkMax)) * 100)));

  // Clamp floating preview pill within safe viewport margins
  const pillStyle = (() => {
    if (!cursorPos) return undefined;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const left = Math.max(120, Math.min(vw - 150, cursorPos.x + 20));
    const top = Math.max(84, Math.min(vh - 150, cursorPos.y - 44));
    return { left: `${left}px`, top: `${top}px` };
  })();

  const previewMeta = livePreview ? INK_CONSTRUCT_META[livePreview.kind] : null;
  const previewOutOfInk = Boolean(livePreview && livePreview.inkCost > inkResource);
  const previewIsError = Boolean(livePreview && (!livePreview.valid || previewOutOfInk));

  return (
    <>
      {/* Brief Cinnabar Seal Flash (remains visible for 1.5s even right after exiting draw mode) */}
      {phase === 'playing' && sealFlash && (
        <div
          key={sealFlash.id}
          className="ink-seal-flash"
          style={{ '--ink-seal-glow': sealFlash.accentColor } as React.CSSProperties}
          aria-live="polite"
        >
          <span className="ink-seal-chop">{sealFlash.glyph}</span>
          <div className="ink-seal-copy">
            <strong>成案 · {sealFlash.title}</strong>
            <small>{sealFlash.subtitle}</small>
          </div>
        </div>
      )}

      {showOverlay && (
        <div className="ink-draw-overlay" role="dialog" aria-modal="false" aria-label="落墨成案水墨画布">
          {/* Soft Song Xuan-Paper Edge Vignette */}
          <div className="ink-paper-vignette" aria-hidden="true" />

          {/* Interactive Full-Viewport Calligraphy Canvas */}
          <canvas
            ref={canvasRef}
            className={`ink-draw-canvas ${isDrawing ? 'is-drawing' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={() => {
              if (!isDrawing) setCursorPos(null);
            }}
          />

          {/* Cinnabar Brush Tip Reticle (desktop hover feedback) */}
          {cursorPos && !isDrawing && (
            <div
              className="ink-brush-cursor"
              style={{ left: `${cursorPos.x}px`, top: `${cursorPos.y}px` }}
              aria-hidden="true"
            />
          )}

          {/* Top Compact Bar: AI Mode Transparency + Inkwell Meter + Construct Count + Quick Actions */}
          <header className="ink-top-bar">
            <div className="ink-top-status">
              <span className="ink-mode-emblem">落墨成案</span>
              <span
                className={`ink-ai-badge ${inkEngineMode === 'cloud_llm' ? 'is-cloud' : 'is-local'}`}
                title={
                  inkEngineMode === 'cloud_llm'
                    ? '已连接云端大模型 API 辅助识墨（超时自动回退本地引擎）'
                    : '毫秒级本地水墨几何与场景语义识别引擎（离线零延迟）'
                }
              >
                <i aria-hidden="true" />
                {inkEngineMode === 'cloud_llm' ? '云端大模型识墨' : '本地水墨意图引擎'}
              </span>
            </div>

            <div className="ink-top-meters">
              <div className={`ink-meter-pill ${inkResource < 20 ? 'is-low' : ''}`}>
                <span className="ink-meter-label">墨量</span>
                <span className="ink-meter-track" aria-hidden="true">
                  <span className="ink-meter-fill" style={{ width: `${inkPct}%` }} />
                </span>
                <strong className="tabular">
                  {inkResource} / {inkMax}
                </strong>
              </div>

              <span className="ink-construct-pill tabular">
                造物 <strong>{inkConstructCount}</strong> / {inkMaxConstructs}
              </span>
            </div>

            <div className="ink-top-actions">
              <button
                type="button"
                className={`ink-mini-btn ${stayInMode ? 'is-toggled' : ''}`}
                onClick={() => setStayInMode((v) => !v)}
                aria-pressed={stayInMode}
                title="开启后每次画完留在画布内可连续绘制多笔"
              >
                连绘 {stayInMode ? '开' : '关'}
              </button>
              <button
                type="button"
                className="ink-mini-btn"
                disabled={inkConstructCount === 0}
                onClick={() => engineRef.current?.undoLastInkConstruct()}
                title="洗墨撤回最新一笔并返还 75% 墨量 (Z)"
              >
                洗墨撤回 (Z) +75%墨
              </button>
              <button
                type="button"
                className="ink-mini-btn"
                disabled={inkConstructCount === 0}
                onClick={() => engineRef.current?.clearAllInkConstructs()}
                title="清空当前全部墨物"
              >
                清空墨迹
              </button>
              <button
                type="button"
                className="ink-mini-btn is-exit"
                onClick={() => engineRef.current?.toggleInkDrawMode(false)}
                title="退出落墨模式恢复行球 (E / Esc)"
              >
                退出落墨 (E)
              </button>
            </div>
          </header>

          {/* Subtle Center Prompt when idle */}
          {!isDrawing && !committing && !errorToast && (
            <div className="ink-center-whisper" aria-hidden="true">
              {inkForcedKind
                ? `已执「${INK_CONSTRUCT_META[inkForcedKind].name}」印：${INK_CONSTRUCT_META[inkForcedKind].gestureHint}`
                : '按住拖曳挥毫：跨沟画线成桥 · 画圆成镇 · 绘弧成障 · 画箭/螺旋御风 · V角成跃鼓'}
            </div>
          )}

          {/* Live Floating Stroke Intent Preview Pill near Brush Tip */}
          {isDrawing && livePreview && previewMeta && pillStyle && (
            <div
              className={`ink-live-preview-pill ${previewIsError ? 'is-error' : ''}`}
              style={pillStyle}
              role="status"
              aria-live="polite"
            >
              <span
                className="ink-preview-glyph"
                style={{ backgroundColor: previewIsError ? '#a62619' : previewMeta.accentColor }}
              >
                {previewMeta.sealGlyph}
              </span>
              <div className="ink-preview-body">
                <strong>
                  {livePreview.title || previewMeta.name}
                  {livePreview.isUpdraft ? ' · 升空流' : ''}
                </strong>
                <span>
                  {previewOutOfInk
                    ? `墨量不足（需 ${livePreview.inkCost}，当前 ${inkResource}）`
                    : !livePreview.valid
                      ? livePreview.invalidReason || '继续延长笔迹'
                      : `预计耗墨 ${livePreview.inkCost} · 松手成案`}
                </span>
              </div>
            </div>
          )}

          {/* Error / Validation Feedback Toast */}
          {errorToast && (
            <div className="ink-error-toast" role="alert">
              {errorToast}
            </div>
          )}

          {/* Bottom Intent Selector Seal Dock */}
          <footer className="ink-bottom-dock" aria-label="落墨意图与笔印选择">
            <button
              type="button"
              className={`ink-seal-pill is-auto ${inkForcedKind === null ? 'is-active' : ''}`}
              onClick={() => handleSelectKind(null)}
              aria-pressed={inkForcedKind === null}
              title="交由 AI 根据笔势几何与周边 3D 地形自动判别造物"
            >
              <span className="ink-pill-glyph">✦</span>
              <span className="ink-pill-text">
                <strong>AI自动识墨</strong>
                <small>随势判意</small>
              </span>
            </button>

            {INK_CONSTRUCT_KINDS.map((kind) => {
              const meta = INK_CONSTRUCT_META[kind];
              const active = inkForcedKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  className={`ink-seal-pill ${active ? 'is-active' : ''}`}
                  style={{ '--pill-accent': meta.glowColor } as React.CSSProperties}
                  onClick={() => handleSelectKind(active ? null : kind)}
                  aria-pressed={active}
                  title={`${meta.name}（${meta.costLabel}墨）：${meta.shortTip}`}
                >
                  <span className="ink-pill-glyph" style={{ backgroundColor: meta.accentColor }}>
                    {meta.sealGlyph}
                  </span>
                  <span className="ink-pill-text">
                    <strong>{meta.shortName}</strong>
                    <small className="tabular">{meta.costLabel}</small>
                  </span>
                </button>
              );
            })}
          </footer>
        </div>
      )}
    </>
  );
};
