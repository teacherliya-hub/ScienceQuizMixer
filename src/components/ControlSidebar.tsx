import React, { useMemo } from 'react';
import { Dices, ShieldCheck } from 'lucide-react';
import { Difficulty, MixerConfig, QuizBank, Subject } from '../types/quiz';

interface Props {
  bank: QuizBank;
  config: MixerConfig;
  poolSize: number;
  onChange: (next: MixerConfig) => void;
  onReshuffle: () => void;
}

const ALL_SUBJECTS: Subject[] = ['生物', '理化', '地科'];
const ALL_DIFFS: Difficulty[] = ['基礎必搶', '迷思陷阱', '進階應用'];

export const ControlSidebar: React.FC<Props> = ({
  bank,
  config,
  poolSize,
  onChange,
  onReshuffle,
}) => {
  const visibleUnits = useMemo(() => {
    if (config.subjects.length === 0) return bank.units;
    return bank.units.filter((u) => config.subjects.includes(u.subject));
  }, [bank.units, config.subjects]);

  const visibleCrossTopics = useMemo(() => {
    const set = new Set<string>();
    for (const u of visibleUnits) {
      if (u.cross_topic) set.add(u.cross_topic);
    }
    return Array.from(set);
  }, [visibleUnits]);

  const toggleSubject = (sub: Subject) => {
    const exists = config.subjects.includes(sub);
    const nextSubs = exists
      ? config.subjects.filter((s) => s !== sub)
      : [...config.subjects, sub];
    const finalSubs = nextSubs.length === 0 ? ALL_SUBJECTS : nextSubs;
    const allowedUnitIds = new Set(
      bank.units.filter((u) => finalSubs.includes(u.subject)).map((u) => u.unit_id)
    );
    onChange({
      ...config,
      subjects: finalSubs,
      selectedUnits: config.selectedUnits.filter((id) => allowedUnitIds.has(id)),
    });
  };

  const toggleUnit = (uid: string) => {
    const exists = config.selectedUnits.includes(uid);
    onChange({
      ...config,
      selectedUnits: exists
        ? config.selectedUnits.filter((u) => u !== uid)
        : [...config.selectedUnits, uid],
    });
  };

  const toggleCross = (topic: string) => {
    const exists = config.selectedCrossTopics.includes(topic);
    onChange({
      ...config,
      selectedCrossTopics: exists
        ? config.selectedCrossTopics.filter((t) => t !== topic)
        : [...config.selectedCrossTopics, topic],
    });
  };

  const toggleDifficulty = (diff: Difficulty) => {
    const exists = config.difficulties.includes(diff);
    const next = exists
      ? config.difficulties.filter((d) => d !== diff)
      : [...config.difficulties, diff];
    onChange({ ...config, difficulties: next.length === 0 ? ALL_DIFFS : next });
  };

  const subClass = (s: Subject) =>
    s === '生物' ? 'sub-bio' : s === '理化' ? 'sub-pc' : 'sub-earth';

  return (
    <aside className="sidebar-panel" aria-label="組題控制台">
      {/* 1. Subject */}
      <div className="control-group">
        <div className="section-label">
          <span>1. 選擇科目</span>
          <button
            type="button"
            className="mini-link"
            onClick={() =>
              onChange({ ...config, subjects: ALL_SUBJECTS, selectedUnits: [], selectedCrossTopics: [] })
            }
          >
            全選三科
          </button>
        </div>
        <div className="chip-row">
          {ALL_SUBJECTS.map((sub) => (
            <button
              key={sub}
              id={`subject-btn-${sub}`}
              type="button"
              className={`chip-btn ${config.subjects.includes(sub) ? `active ${subClass(sub)}` : ''}`}
              onClick={() => toggleSubject(sub)}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Dual-tag Filter: Units or Cross-Topics */}
      <div className="control-group">
        <div className="section-label">
          <span>2. 範圍篩選（未勾選＝全範圍）</span>
          {(config.selectedUnits.length > 0 || config.selectedCrossTopics.length > 0) && (
            <button
              type="button"
              className="mini-link"
              onClick={() =>
                onChange({ ...config, selectedUnits: [], selectedCrossTopics: [] })
              }
            >
              清除勾選
            </button>
          )}
        </div>
        <div className="segmented">
          <button
            type="button"
            className={config.filterMode === 'unit' ? 'active' : ''}
            onClick={() => onChange({ ...config, filterMode: 'unit' })}
          >
            六冊／116達B單元
          </button>
          <button
            type="button"
            className={config.filterMode === 'cross_topic' ? 'active' : ''}
            onClick={() => onChange({ ...config, filterMode: 'cross_topic' })}
          >
            跨冊大主題
          </button>
        </div>

        {config.filterMode === 'unit' ? (
          <div className="unit-checklist">
            {visibleUnits.map((u) => (
              <label key={u.unit_id} className="unit-item">
                <input
                  type="checkbox"
                  checked={config.selectedUnits.includes(u.unit_id)}
                  onChange={() => toggleUnit(u.unit_id)}
                />
                <span className="unit-code">{u.unit_id}</span>
                <span>{u.unit_name}</span>
              </label>
            ))}
          </div>
        ) : (
          <div className="unit-checklist">
            {visibleCrossTopics.map((topic) => (
              <label key={topic} className="unit-item">
                <input
                  type="checkbox"
                  checked={config.selectedCrossTopics.includes(topic)}
                  onChange={() => toggleCross(topic)}
                />
                <span>{topic}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* 3. Difficulty */}
      <div className="control-group">
        <div className="section-label">
          <span>3. 難度分級</span>
        </div>
        <div className="chip-row">
          {ALL_DIFFS.map((diff) => (
            <button
              key={diff}
              type="button"
              className={`chip-btn ${config.difficulties.includes(diff) ? 'active' : ''}`}
              onClick={() => toggleDifficulty(diff)}
            >
              {diff}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Combinatorial Question Types */}
      <div className="control-group">
        <div className="section-label">
          <span>4. 排列組合題型</span>
        </div>
        <div className="mode-grid">
          <label className={`mode-toggle ${config.enabledModes.coreMc ? 'active' : ''}`}>
            <input
              type="checkbox"
              checked={config.enabledModes.coreMc}
              onChange={(e) =>
                onChange({
                  ...config,
                  enabledModes: { ...config.enabledModes, coreMc: e.target.checked },
                })
              }
            />
            四選一快選
          </label>
          <label className={`mode-toggle ${config.enabledModes.matrixSwap ? 'active' : ''}`}>
            <input
              type="checkbox"
              checked={config.enabledModes.matrixSwap}
              onChange={(e) =>
                onChange({
                  ...config,
                  enabledModes: { ...config.enabledModes, matrixSwap: e.target.checked },
                })
              }
            />
            矩陣正反互換
          </label>
          <label className={`mode-toggle ${config.enabledModes.matrixCombo ? 'active' : ''}`}>
            <input
              type="checkbox"
              checked={config.enabledModes.matrixCombo}
              onChange={(e) =>
                onChange({
                  ...config,
                  enabledModes: { ...config.enabledModes, matrixCombo: e.target.checked },
                })
              }
            />
            2×2雙條件配對
          </label>
          <label className={`mode-toggle ${config.enabledModes.trueFalse ? 'active' : ''}`}>
            <input
              type="checkbox"
              checked={config.enabledModes.trueFalse}
              onChange={(e) =>
                onChange({
                  ...config,
                  enabledModes: { ...config.enabledModes, trueFalse: e.target.checked },
                })
              }
            />
            是非打假題
          </label>
        </div>
      </div>

      {/* 5. Deck size, Time limit, Anti-spoiler */}
      <div className="control-group">
        <div className="field-row">
          <div className="field-box">
            <label htmlFor="select-count">本場抽題數</label>
            <select
              id="select-count"
              value={config.count}
              onChange={(e) => onChange({ ...config, count: Number(e.target.value) })}
            >
              <option value={10}>10 題（暖身）</option>
              <option value={15}>15 題（標準）</option>
              <option value={20}>20 題（半節）</option>
              <option value={30}>30 題（全節）</option>
            </select>
          </div>
          <div className="field-box">
            <label htmlFor="select-time">搶答秒數</label>
            <select
              id="select-time"
              value={String(config.timeMode)}
              onChange={(e) => {
                const v = e.target.value;
                onChange({
                  ...config,
                  timeMode: v === 'auto' ? 'auto' : (Number(v) as 10 | 20 | 30),
                });
              }}
            >
              <option value="auto">自動 10–20s</option>
              <option value="10">統一 10 秒</option>
              <option value="20">統一 20 秒</option>
              <option value="30">統一 30 秒</option>
            </select>
          </div>
        </div>
        <div className="field-box" style={{ marginTop: 10 }}>
          <label htmlFor="select-dedup" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <ShieldCheck size={14} /> 單場防爆雷去重（同概念矩陣上限）
          </label>
          <select
            id="select-dedup"
            value={config.maxPerMatrix}
            onChange={(e) =>
              onChange({ ...config, maxPerMatrix: Number(e.target.value) as 1 | 2 | 99 })
            }
          >
            <option value={1}>嚴格不重複（每組矩陣最多 1 題）</option>
            <option value={2}>適度練習（每組矩陣最多 2 題）</option>
            <option value={99}>不限制（適合單一單元衝刺）</option>
          </select>
        </div>
      </div>

      {/* Primary Action */}
      <div>
        <button
          id="btn-reshuffle-deck"
          type="button"
          className="btn btn-primary btn-block"
          onClick={onReshuffle}
        >
          <Dices size={18} />
          重新排列組合抽題
        </button>
        <p style={{ margin: '8px 0 0', fontSize: '0.75rem', color: 'var(--ink-muted)', textAlign: 'center' }}>
          目前篩選池可組合 <strong style={{ color: 'var(--teal-600)' }}>{poolSize}</strong> 道獨立題目
        </p>
      </div>
    </aside>
  );
};
