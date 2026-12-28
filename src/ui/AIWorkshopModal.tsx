import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { generateCustomLevelFromPrompt } from '../levels/aiLevelParser';
import type { GameEngine } from '../core/GameEngine';

interface AIWorkshopModalProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
  onClose: () => void;
}

const PRESETS = [
  '狂风很大、全是铜钱和断桥铜铃的地狱书案',
  '满地宣纸鹤配博山香炉热风起飞的仙境书案',
  '磁吸青铜尺窄轨加裁纸刀摆锤与紫檀矮门',
  '天青瓷珠极速滑行配朱砂印泥弹跳断坑',
];

export const AIWorkshopModal: React.FC<AIWorkshopModalProps> = ({ engineRef, onClose }) => {
  const { aiConfig, setAiConfig } = useGameStore();
  const [prompt, setPrompt] = useState(PRESETS[0]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [showApiConfig, setShowApiConfig] = useState(false);

  const handleGenerate = async () => {
    setBusy(true);
    setStatusMsg('案灵正依敕令排布书案机关并校验物理连通性…');
    try {
      const result = await generateCustomLevelFromPrompt(prompt, aiConfig);
      setStatusMsg(result.summary);
      engineRef.current?.startCustomLevel(result.level);
      onClose();
    } catch {
      setStatusMsg('解析异常，已回退默认奇书案，请重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="workshop-modal">
        <div className="workshop-header">
          <div>
            <div className="poster-badge">AI 一句话造案工坊</div>
            <h2>执笔造案 · 自然语言实时生成 3D 赛道</h2>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            ✕ 关闭
          </button>
        </div>

        <p className="workshop-desc">
          输入任意文房机关组合（支持关键词：<strong>狂风/热风香炉/铜钱/铜铃吊桥/青铜尺磁石/裁纸刀/紫檀矮门/朱砂弹跳/算筹/瓷珠</strong>），
          即时经 JSON Schema 校验生成可玩 3D 书案。无网络或未配置 API Key 时自动启用本地规则引擎，确保零报错！
        </p>

        <textarea
          className="workshop-textarea"
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="例如：风很大、全是铜钱和断桥的地狱书案…"
        />

        <div className="preset-chips">
          {PRESETS.map((text) => (
            <button key={text} type="button" className="preset-chip" onClick={() => setPrompt(text)}>
              {text}
            </button>
          ))}
        </div>

        {statusMsg && <div className="workshop-status">{statusMsg}</div>}

        <div className="workshop-actions">
          <button
            type="button"
            className="scroll-cta primary"
            disabled={busy}
            onClick={handleGenerate}
          >
            {busy ? '正在铺宣建案…' : '立即生成并开滚！'}
          </button>
          <button
            type="button"
            className="scroll-cta ghost"
            onClick={() => setShowApiConfig((v) => !v)}
          >
            {showApiConfig ? '收起大模型 API 配置' : '大模型 API 配置（可选，默认离线可用）'}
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
              <span>启用 OpenAI 兼容大模型 API 增强（案灵评书 / 文物赐名 / 造案 JSON）</span>
            </label>
            <div className="api-fields">
              <input
                type="text"
                placeholder="Endpoint (如 https://api.openai.com/v1/chat/completions)"
                value={aiConfig.endpoint}
                onChange={(e) => setAiConfig({ endpoint: e.target.value })}
              />
              <input
                type="text"
                placeholder="Model (如 gpt-4o-mini / deepseek-chat)"
                value={aiConfig.model}
                onChange={(e) => setAiConfig({ model: e.target.value })}
              />
              <input
                type="password"
                placeholder="API Key（仅保存在本地浏览器，不上传任何服务器）"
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
