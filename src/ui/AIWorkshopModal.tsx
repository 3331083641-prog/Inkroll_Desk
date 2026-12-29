import React, { useMemo, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { generateCustomLevelFromPrompt } from '../levels/aiLevelParser';
import { extractPromptConcepts } from '../ai/proceduralPropFactory';
import type { GameEngine } from '../core/GameEngine';

interface AIWorkshopModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onClose: () => void;
}

const STUDIO_PRESETS = [
  '月夜红灯笼古桥，满桌青铜剑与风车摆锤',
  '烟雨竹林茶馆，荷花太湖石配移动纸筏与热风',
  '雪落寒梅御书房，白玉元宝跷跷板与八卦机关',
  '桂花糕与奶酪轮的疯狂甜品书案',
];

export const AIWorkshopModal: React.FC<AIWorkshopModalProps> = ({ engineRef, onClose }) => {
  const { aiConfig, setAiConfig } = useGameStore();
  const [prompt, setPrompt] = useState(STUDIO_PRESETS[0]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [showApiConfig, setShowApiConfig] = useState(false);

  const preview = useMemo(() => extractPromptConcepts(prompt), [prompt]);

  const handleGenerate = async () => {
    if (busy) return;
    setBusy(true);
    setStatusMsg('案灵正在依句塑模、布设立体机关并校验物理连通性…');
    try {
      const result = await generateCustomLevelFromPrompt(prompt, aiConfig);
      setStatusMsg(result.summary);
      engineRef.current?.startCustomLevel(result.level);
      onClose();
    } catch {
      setStatusMsg('解析遇到异常，已回退默认奇书案，请重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="AI 一句话造案工坊"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="workshop-modal">
        <div className="workshop-header">
          <div className="workshop-title-lockup">
            <span className="seal-chop small" aria-hidden="true">
              造案
            </span>
            <div>
              <h2>AI 一句话造案工坊</h2>
              <p className="workshop-sub">写下你的书案意境与器物，实时塑模并铺展十余道立体闯关机关</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="关闭造案工坊"
          >
            ✕
          </button>
        </div>

        {/* Atmospheric Prompt Input */}
        <div className="workshop-editor">
          <label htmlFor="ai-prompt-input" className="sr-only">
            描述你想生成的书案场景与机关
          </label>
          <textarea
            id="ai-prompt-input"
            className="workshop-textarea"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="例如：月夜红灯笼古桥，满桌青铜剑与风车摆锤…"
          />

          <div className="preset-list" role="group" aria-label="灵感范例">
            {STUDIO_PRESETS.map((text) => (
              <button
                key={text}
                type="button"
                className={`preset-btn ${prompt === text ? 'is-selected' : ''}`}
                onClick={() => setPrompt(text)}
              >
                {text}
              </button>
            ))}
          </div>
        </div>

        {/* Real-Time Live Forge Preview */}
        <section className="forge-preview" aria-label="实时塑模与机关预览">
          <div
            className="forge-atmosphere-bar"
            style={{
              background: `linear-gradient(105deg, ${preview.theme.skyColor} 0%, ${preview.theme.fogColor} 58%, ${preview.theme.sunColor}44 100%)`,
            }}
          >
            <div className="forge-atmo-main">
              <span
                className="atmo-sun-orb"
                style={{ backgroundColor: preview.theme.sunColor, boxShadow: `0 0 14px ${preview.theme.sunColor}` }}
                aria-hidden="true"
              />
              <div>
                <div className="forge-title-line">
                  <strong>{preview.suggestedTitle}</strong>
                  <span className="forge-obstacle-count tabular">
                    约 {preview.estimatedObstacles} 道机关
                  </span>
                </div>
                <span className="forge-atmo-label">{preview.theme.label}</span>
              </div>
            </div>
            <div className="forge-palette-dots" aria-hidden="true">
              <i style={{ backgroundColor: preview.theme.skyColor }} />
              <i style={{ backgroundColor: preview.theme.deskTint }} />
              <i style={{ backgroundColor: preview.theme.sunColor }} />
              <i style={{ backgroundColor: preview.theme.ambientTint }} />
            </div>
          </div>

          <div className="forge-grid">
            <div className="forge-group">
              <span className="forge-group-label">定制 3D 粘附器物</span>
              <div className="forge-item-row">
                {preview.customPropsPreview.map((item) => (
                  <span key={`${item.archetype}-${item.name}`} className="forge-item">
                    <span
                      className="forge-dual-dot"
                      style={{
                        background: `linear-gradient(135deg, ${item.primaryColor} 50%, ${item.accentColor} 50%)`,
                      }}
                    />
                    <span className="forge-item-name">{item.name}</span>
                    {item.traitHint && <span className="forge-item-hint">{item.traitHint}</span>}
                  </span>
                ))}
              </div>
            </div>

            <div className="forge-group">
              <span className="forge-group-label">案畔定制景致</span>
              <div className="forge-item-row">
                {preview.customDecorPreview.map((item) => (
                  <span key={`${item.archetype}-${item.name}`} className="forge-item subtle">
                    <span
                      className="forge-dual-dot"
                      style={{
                        background: `linear-gradient(135deg, ${item.primaryColor} 50%, ${item.accentColor} 50%)`,
                      }}
                    />
                    <span className="forge-item-name">{item.name}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="forge-group full">
              <span className="forge-group-label">拟布立体闯关机关</span>
              <div className="forge-obstacle-row">
                {preview.obstacleTags.map((tag) => (
                  <span key={tag} className="forge-obstacle-tag">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {statusMsg && <div className="workshop-status">{statusMsg}</div>}

        <div className="workshop-footer">
          <button
            type="button"
            className="btn-lacquer-primary workshop-launch"
            disabled={busy}
            onClick={handleGenerate}
          >
            {busy ? '正在铺宣塑模…' : '展宣造案 · 即刻开滚'}
          </button>

          <button
            type="button"
            className="workshop-api-toggle"
            aria-expanded={showApiConfig}
            onClick={() => setShowApiConfig((v) => !v)}
          >
            <span>高级：连接云端大模型 API</span>
            <span className="api-caret" aria-hidden="true">
              {showApiConfig ? '▴' : '▾'}
            </span>
          </button>
        </div>

        {showApiConfig && (
          <div className="api-config-box">
            <label className="api-toggle">
              <input
                type="checkbox"
                checked={aiConfig.enabled}
                onChange={(e) => setAiConfig({ enabled: e.target.checked })}
              />
              <span>启用 OpenAI 兼容云端大模型（未配置时默认使用本地语义塑模引擎，离线零报错）</span>
            </label>
            <div className="api-fields">
              <input
                type="text"
                placeholder="Endpoint（如 https://api.openai.com/v1/chat/completions）"
                value={aiConfig.endpoint}
                onChange={(e) => setAiConfig({ endpoint: e.target.value })}
              />
              <input
                type="text"
                placeholder="Model（如 gpt-4o-mini / deepseek-chat）"
                value={aiConfig.model}
                onChange={(e) => setAiConfig({ model: e.target.value })}
              />
              <input
                type="password"
                placeholder="API Key（仅保存在本地浏览器，不上传至任何服务器）"
                value={aiConfig.apiKey}
                onChange={(e) => setAiConfig({ apiKey: e.target.value })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
