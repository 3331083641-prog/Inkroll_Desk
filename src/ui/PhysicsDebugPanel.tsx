import React from 'react';
import { useGameStore } from '../store/gameStore';
import type { GameEngine } from '../core/GameEngine';

interface PhysicsDebugPanelProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
}

/**
 * Hidden completely by default during normal gameplay!
 * Appears ONLY when toggled via F2 / Tab or the ☰ 案卷 drawer.
 */
export const PhysicsDebugPanel: React.FC<PhysicsDebugPanelProps> = ({ engineRef }) => {
  const {
    physicsDebug,
    togglePhysicsDebug,
    debugStats,
    eccentricity,
    attachedProps,
    isCharging,
    liveTuning,
    setLiveTuning,
    resetLiveTuning,
    regressionRunning,
    regressionReport,
  } = useGameStore();

  if (!physicsDebug) return null;

  const colliderDiff = debugStats.activeColliders - debugStats.baselineColliders;
  const eccPct = Math.round(eccentricity * 100);

  const runSuite = (mode: 't1' | 't2' | 't3' | 't4' | 't5') => {
    void engineRef.current?.runPhysicsRegressionSuite(mode);
  };

  const runAll7 = () => {
    void engineRef.current?.runAllRegressionTests();
  };

  const runTest6 = () => {
    void engineRef.current?.runTest6V6Mechanics();
  };

  const runTest7 = () => {
    void engineRef.current?.runTest7InkToWorld();
  };

  return (
    <div className="phys-debug-anchor">
      <div className="phys-debug-card" role="region" aria-label="Rapier 3D 物理调试与调参面板">
        <div className="phys-debug-hdr">
          <span>RAPIER 3D 物理遥测</span>
          <div className="phys-hdr-right">
            <span className={debugStats.fps >= 50 ? 'ok' : 'warn'}>{debugStats.fps} FPS</span>
            <button
              type="button"
              className="phys-close-btn"
              onClick={togglePhysicsDebug}
              title="收起面板 (F2 / Tab)"
              aria-label="收起物理调试面板"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="phys-row">
          <span>渲染管线</span>
          <strong className="ok">{debugStats.renderPipelineInfo}</strong>
        </div>

        <div className="phys-row">
          <span>活跃 Colliders</span>
          <strong className={colliderDiff === 0 ? 'ok' : 'warn'}>
            {debugStats.activeColliders} / 基准 {debugStats.baselineColliders}
            {colliderDiff === 0 ? ' (0泄漏)' : ` (${colliderDiff > 0 ? '+' : ''}${colliderDiff})`}
          </strong>
        </div>

        <div className="phys-row">
          <span>受控偏心率 / 虚拟质心</span>
          <strong>
            {eccPct}% ({debugStats.virtualComMm} mm)
          </strong>
        </div>

        <div className="phys-row">
          <span>水平线速度 / 包络半径</span>
          <strong>
            {debugStats.horizSpeed.toFixed(2)} m/s · R={debugStats.envelopeRadius.toFixed(2)}m
          </strong>
        </div>

        <div className="phys-row">
          <span>蓄力定身刹车</span>
          <strong className={isCharging ? 'accent' : ''}>
            {isCharging ? '定身阻尼 4.0 激活' : '常规滚动 0.42'}
          </strong>
        </div>

        <div className="phys-row">
          <span>防卡死脱困补偿</span>
          <strong className={debugStats.isUnsticking ? 'accent' : ''}>
            {debugStats.isUnsticking
              ? `爬坡助推 ${debugStats.unstickMultiplier.toFixed(2)}×`
              : '待命 (1.00×)'}
          </strong>
        </div>

        {/* Live Real-Time Physics Tuning Sliders */}
        <div className="phys-tuning-box">
          <div className="phys-tuning-hdr">
            <span>实时手感调参</span>
            <button type="button" className="phys-mini-reset" onClick={resetLiveTuning}>
              ↺ 默认
            </button>
          </div>
          <label className="phys-slider-row">
            <span>重力 {liveTuning.gravityY.toFixed(1)}</span>
            <input
              type="range"
              min={-26}
              max={-10}
              step={0.5}
              value={liveTuning.gravityY}
              onChange={(e) => setLiveTuning({ gravityY: Number(e.target.value) })}
            />
          </label>
          <label className="phys-slider-row">
            <span>驱动 {liveTuning.driveMult.toFixed(2)}×</span>
            <input
              type="range"
              min={0.65}
              max={1.55}
              step={0.05}
              value={liveTuning.driveMult}
              onChange={(e) => setLiveTuning({ driveMult: Number(e.target.value) })}
            />
          </label>
          <label className="phys-slider-row">
            <span>转向 {liveTuning.turnRateMult.toFixed(2)}×</span>
            <input
              type="range"
              min={0.60}
              max={1.65}
              step={0.05}
              value={liveTuning.turnRateMult}
              onChange={(e) => setLiveTuning({ turnRateMult: Number(e.target.value) })}
            />
          </label>
          <label className="phys-slider-row">
            <span>偏心 {liveTuning.wobbleMult.toFixed(2)}×</span>
            <input
              type="range"
              min={0.40}
              max={1.60}
              step={0.05}
              value={liveTuning.wobbleMult}
              onChange={(e) => setLiveTuning({ wobbleMult: Number(e.target.value) })}
            />
          </label>
        </div>

        <div className="phys-attached-box">
          <span className="phys-sub-lbl">
            已焊接子碰撞体 ({attachedProps.length} · 单件物理质量 0.001)：
          </span>
          <div className="phys-tag-wrap">
            {attachedProps.length === 0 ? (
              <span className="phys-empty">无附着物（核心 R={debugStats.coreRadius.toFixed(2)}m）</span>
            ) : (
              attachedProps.map((item) => (
                <span key={item.id} className="phys-chip">
                  {item.label}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="phys-reg-section">
          <span className="phys-sub-lbl">实机物理回归自检（60Hz Rapier 真实帧）：</span>
          <div className="phys-reg-btns">
            <button
              type="button"
              className="phys-reg-btn primary"
              disabled={regressionRunning}
              onClick={runAll7}
            >
              {regressionRunning ? '正在实测…' : '▶ 全套7项回归'}
            </button>
            <button type="button" className="phys-reg-btn" disabled={regressionRunning} onClick={() => runSuite('t1')}>
              ①猛粘
            </button>
            <button type="button" className="phys-reg-btn" disabled={regressionRunning} onClick={() => runSuite('t2')}>
              ②15°坡
            </button>
            <button type="button" className="phys-reg-btn" disabled={regressionRunning} onClick={() => runSuite('t3')}>
              ③击铃
            </button>
            <button type="button" className="phys-reg-btn" disabled={regressionRunning} onClick={() => runSuite('t4')}>
              ④20轮
            </button>
            <button type="button" className="phys-reg-btn" disabled={regressionRunning} onClick={() => runSuite('t5')}>
              ⑤益智
            </button>
            <button type="button" className="phys-reg-btn v6" disabled={regressionRunning} onClick={runTest6}>
              ⑥百廿机枢
            </button>
            <button type="button" className="phys-reg-btn v7" disabled={regressionRunning} onClick={runTest7}>
              ⑦一笔成案
            </button>
          </div>
          {regressionReport && (
            <pre id="phys-regression-report" className="phys-reg-report">
              {regressionReport}
            </pre>
          )}
        </div>

        <div className="phys-legend-bar">
          <span>
            <i style={{ background: '#00f0ff' }} /> 虚拟质心
          </span>
          <span>
            <i style={{ background: '#c83e2b' }} /> 离心抛物线
          </span>
          <span>
            <i style={{ background: '#78ff96' }} /> 碰撞线框
          </span>
        </div>
      </div>
    </div>
  );
};
