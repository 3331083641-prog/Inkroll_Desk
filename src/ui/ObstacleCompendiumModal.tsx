import React, { useMemo, useState } from 'react';
import {
  CHAPTER_BY_LEVEL_ID,
  CHAPTER_ENVIRONMENTS,
  MECHANISM_LABELS,
  OBSTACLE_CATALOG,
  OBSTACLE_STATS,
  V6_NEW_MECHANISMS,
  type ObstacleCatalogEntry,
  type ObstacleMechanismKey,
} from '../levels/obstacleCatalog';
import { PROP_CATALOG, PROP_TYPE_LIST } from '../entities/PropCatalog';
import { MOUNT_LIST } from '../core/physicsConfig';

type CompendiumTab = 'compendium' | 'props' | 'controls';

interface ObstacleCompendiumModalProps {
  initialTab?: CompendiumTab;
  initialChapter?: number; // 0 = all, 1..8 = specific chapter
  onClose: () => void;
  onPlayChapter: (chapterZeroIndex: number) => void;
}

const V6_MECH_SET = new Set<ObstacleMechanismKey>(V6_NEW_MECHANISMS);

export const ObstacleCompendiumModal: React.FC<ObstacleCompendiumModalProps> = ({
  initialTab = 'compendium',
  initialChapter = 0,
  onClose,
  onPlayChapter,
}) => {
  const [activeTab, setActiveTab] = useState<CompendiumTab>(initialTab);
  const [selectedChapter, setSelectedChapter] = useState<number>(initialChapter);
  const [puzzleOnly, setPuzzleOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const activeChapterMeta = useMemo(
    () => (selectedChapter > 0 ? CHAPTER_ENVIRONMENTS.find((c) => c.chapterIndex === selectedChapter) ?? null : null),
    [selectedChapter]
  );

  const chapterScopedList = useMemo(() => {
    if (selectedChapter === 0) return OBSTACLE_CATALOG;
    return OBSTACLE_CATALOG.filter((o) => o.chapterIndex === selectedChapter);
  }, [selectedChapter]);

  const scopedPuzzleCount = useMemo(
    () => chapterScopedList.filter((o) => o.isPuzzle).length,
    [chapterScopedList]
  );

  const filteredObstacles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapterScopedList.filter((o) => {
      if (puzzleOnly && !o.isPuzzle) return false;
      if (!q) return true;
      const ch = CHAPTER_BY_LEVEL_ID[o.levelId];
      const mechText = o.mechanisms.map((m) => MECHANISM_LABELS[m] || m).join(' ');
      const haystack = [
        o.id,
        o.name,
        o.enName,
        o.categoryLabel,
        o.summary,
        o.strategyTip,
        mechText,
        ch?.chapterNumeral ?? '',
        ch?.title ?? '',
        ch?.environmentName ?? '',
        ch?.environmentBadge ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [chapterScopedList, puzzleOnly, searchQuery]);

  const renderObstacleCard = (entry: ObstacleCatalogEntry) => {
    const ch = CHAPTER_BY_LEVEL_ID[entry.levelId];
    const accentColor = ch?.themeColor ?? '#d6a34a';
    const stars = '★'.repeat(entry.difficulty) + '☆'.repeat(Math.max(0, 5 - entry.difficulty));

    return (
      <article
        key={entry.id}
        className={`obs-card ${entry.isPuzzle ? 'is-puzzle' : ''}`}
        style={{ '--obs-accent': accentColor } as React.CSSProperties}
      >
        <div className="obs-card-head">
          <div className="obs-card-ids">
            <span className="obs-id-seal tabular">#{entry.id}</span>
            <span className="obs-stage-tag tabular">
              第{entry.chapterIndex}回 · {entry.stageIndex}/15
            </span>
          </div>
          <span className={`obs-kind-badge ${entry.isPuzzle ? 'puzzle' : 'skill'}`}>
            {entry.isPuzzle ? `益智 · ${entry.categoryLabel}` : entry.categoryLabel}
          </span>
        </div>

        <div className="obs-card-title-row">
          <h4 className="obs-card-title">{entry.name}</h4>
          <span className="obs-card-diff" title={`难度 ${entry.difficulty}/5`} aria-label={`难度 ${entry.difficulty} 级`}>
            {stars}
          </span>
        </div>

        <div className="obs-meta-row">
          {ch && (
            <button
              type="button"
              className="obs-env-chip"
              onClick={() => setSelectedChapter(ch.chapterIndex)}
              title={`筛选${ch.chapterNumeral} · ${ch.title}（${ch.environmentName}）`}
            >
              <i style={{ backgroundColor: accentColor }} aria-hidden="true" />
              <span>
                {ch.chapterNumeral} · {ch.environmentBadge}
              </span>
            </button>
          )}
          {entry.mechanisms.slice(0, 3).map((mech) => {
            const isV6 = V6_MECH_SET.has(mech);
            return (
              <span key={mech} className={`obs-mech-chip ${isV6 ? 'is-v6' : ''}`}>
                {MECHANISM_LABELS[mech] || mech}
              </span>
            );
          })}
        </div>

        <p className="obs-card-summary">{entry.summary}</p>

        <div className="obs-card-tip">
          <span className="obs-tip-mark">策</span>
          <p>{entry.strategyTip}</p>
        </div>
      </article>
    );
  };

  return (
    <div
      className="modal-backdrop compendium-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="百廿机枢 · 120 种障碍与益智全图鉴"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="compendium-modal">
        {/* Top Modal Header */}
        <header className="compendium-header">
          <div className="compendium-title-group">
            <span className="seal-chop small" aria-hidden="true">
              图鉴
            </span>
            <div>
              <h2>百廿机枢 · 玩法与障碍全图鉴</h2>
              <div className="compendium-stats-line tabular">
                <span className="compendium-stat-pill is-gold">
                  共 {OBSTACLE_STATS.total} 种独立障碍
                </span>
                <span className="compendium-stat-pill is-puzzle">
                  {OBSTACLE_STATS.puzzleCount} 种益智解谜
                </span>
                <span className="compendium-stat-pill">
                  {OBSTACLE_STATS.chapters} 大迥异意境
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="关闭百廿机枢图鉴"
          >
            ✕
          </button>
        </header>

        {/* Primary Tab Bar */}
        <div className="compendium-tabs" role="tablist" aria-label="图鉴分页">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'compendium'}
            className={`compendium-tab ${activeTab === 'compendium' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('compendium')}
          >
            百廿机枢图鉴 ({OBSTACLE_STATS.total})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'props'}
            className={`compendium-tab ${activeTab === 'props' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('props')}
          >
            六大文房奇物
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'controls'}
            className={`compendium-tab ${activeTab === 'controls' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('controls')}
          >
            座驾与操控
          </button>
        </div>

        {/* Tab 1: 120-Obstacle & Puzzle Compendium */}
        {activeTab === 'compendium' && (
          <div className="compendium-body">
            <div className="compendium-controls">
              {/* Chapter Filter Pills */}
              <div className="compendium-chapter-pills" role="group" aria-label="按章节筛选障碍">
                <button
                  type="button"
                  className={`compendium-ch-pill ${selectedChapter === 0 ? 'is-active' : ''}`}
                  onClick={() => setSelectedChapter(0)}
                >
                  全部 ({OBSTACLE_STATS.total})
                </button>
                {CHAPTER_ENVIRONMENTS.map((ch) => (
                  <button
                    key={ch.levelId}
                    type="button"
                    className={`compendium-ch-pill ${selectedChapter === ch.chapterIndex ? 'is-active' : ''}`}
                    style={{ '--ch-color': ch.themeColor } as React.CSSProperties}
                    onClick={() => setSelectedChapter(ch.chapterIndex)}
                  >
                    <i
                      className="compendium-ch-dot"
                      style={{ backgroundColor: ch.themeColor }}
                      aria-hidden="true"
                    />
                    <span>
                      {ch.chapterNumeral} · {ch.title}
                    </span>
                  </button>
                ))}
              </div>

              {/* Puzzle Filter + Search Box */}
              <div className="compendium-filter-row">
                <div className="compendium-toggle-group" role="group" aria-label="筛选益智机关">
                  <button
                    type="button"
                    className={`compendium-toggle-btn ${!puzzleOnly ? 'is-active' : ''}`}
                    onClick={() => setPuzzleOnly(false)}
                  >
                    全部障碍 ({chapterScopedList.length})
                  </button>
                  <button
                    type="button"
                    className={`compendium-toggle-btn ${puzzleOnly ? 'is-active' : ''}`}
                    onClick={() => setPuzzleOnly(true)}
                  >
                    仅看益智机关 ({scopedPuzzleCount})
                  </button>
                </div>

                <div className="compendium-search-wrap">
                  <input
                    type="search"
                    className="compendium-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="检索编号 OBS_、机枢名、机制或破关策略…"
                    aria-label="搜索百廿机枢"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="compendium-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="清空搜索"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <span className="compendium-result-count tabular">
                  已录 {filteredObstacles.length} / {OBSTACLE_STATS.total}
                </span>
              </div>

              {/* Active Chapter Context Banner + One-Click Play CTA */}
              {activeChapterMeta && (
                <div
                  className="compendium-chapter-banner"
                  style={{ '--ch-color': activeChapterMeta.themeColor } as React.CSSProperties}
                >
                  <div className="compendium-chapter-banner-info">
                    <div className="compendium-chapter-banner-title">
                      <i
                        className="compendium-ch-dot"
                        style={{ backgroundColor: activeChapterMeta.themeColor }}
                        aria-hidden="true"
                      />
                      <strong>
                        {activeChapterMeta.chapterNumeral} · {activeChapterMeta.title}
                      </strong>
                      <span className="compendium-banner-env">{activeChapterMeta.environmentName}</span>
                      <span className="compendium-banner-range tabular">
                        {activeChapterMeta.obstacleRange[0]}–{activeChapterMeta.obstacleRange[1]}
                      </span>
                    </div>
                    <p className="compendium-chapter-banner-sub">{activeChapterMeta.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-lacquer-gold compendium-play-btn"
                    onClick={() => onPlayChapter(activeChapterMeta.chapterIndex - 1)}
                  >
                    前往该回试玩
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable 120-Obstacle Card Grid */}
            <div className="compendium-scroll-area">
              {filteredObstacles.length > 0 ? (
                <div className="compendium-grid" data-total-rendered={filteredObstacles.length}>
                  {filteredObstacles.map(renderObstacleCard)}
                </div>
              ) : (
                <div className="obs-empty-state">
                  <p>未找到匹配的机枢词条，请更换关键词或重置筛选条件。</p>
                  <button
                    type="button"
                    className="btn-lacquer-ghost"
                    onClick={() => {
                      setSelectedChapter(0);
                      setPuzzleOnly(false);
                      setSearchQuery('');
                    }}
                  >
                    显示全部 120 道机枢
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Six Scholarly Props */}
        {activeTab === 'props' && (
          <div className="compendium-body compendium-scroll-area">
            <div className="compendium-props-grid">
              {PROP_TYPE_LIST.map((type) => {
                const def = PROP_CATALOG[type];
                return (
                  <article key={type} className="compendium-prop-card">
                    <div className="guide-prop-head">
                      <span className="compendium-prop-title">
                        <span className="prop-swatch" style={{ backgroundColor: def.colorHex }} />
                        <strong>{def.name}</strong>
                      </span>
                      <span>{def.traitBadge}</span>
                    </div>
                    <p>{def.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Four Mounts & Controls */}
        {activeTab === 'controls' && (
          <div className="compendium-body compendium-scroll-area">
            <div className="compendium-controls-layout">
              <section className="guide-section">
                <h3>四款可换座驾（数字键 1–4 实时切换）</h3>
                <div className="compendium-mount-grid">
                  {MOUNT_LIST.map((m) => (
                    <div key={m.id} className="compendium-mount-card">
                      <span className="key-cap">{m.keyNum}</span>
                      <div>
                        <strong>{m.name}</strong>
                        <p>{m.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="guide-section">
                <h3>书案操控方式</h3>
                <dl className="guide-key-grid">
                  <div>
                    <dt>WASD / 方向键</dt>
                    <dd>滚动前行，按 S 狸奴翻身倒踩急刹</dd>
                  </div>
                  <div>
                    <dt>Space 空格</dt>
                    <dd>短按甩出外层杂物瘦身，长按蓄力发射铜钱炮弹击铃或触发令旗</dd>
                  </div>
                  <div>
                    <dt>Q / E / 右键拖动</dt>
                    <dd>自由旋转观察视角，Shift + Q/E 快捷 90° 转向</dd>
                  </div>
                  <div>
                    <dt>1–4 / R / F2 / Tab</dt>
                    <dd>1–4 更换座驾，R 秒回最近驿站，F2 或 Tab 打开物理遥测与 6 项回归面板</dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
