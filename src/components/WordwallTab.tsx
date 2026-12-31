import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, RefreshCw } from 'lucide-react';
import { GeneratedQuestion, MixerConfig, QuizBank } from '../types/quiz';
import { buildWordwallGroupSorts, buildWordwallMatchPairs } from '../engine/mixer';
import {
  downloadWordwallGroupSortCsv,
  downloadWordwallMatchUpCsv,
  downloadWordwallQuizCsv,
  formatTeacherScriptText,
  formatWordwallGroupSortText,
  formatWordwallMatchUpTsv,
  formatWordwallQuizTsv,
  formatWordwallWheelText,
} from '../engine/exporters';

interface Props {
  bank: QuizBank;
  config: MixerConfig;
  deck: GeneratedQuestion[];
  onNotify: (msg: string) => void;
}

type WwSubTab = 'group_sort' | 'match_up' | 'quiz' | 'wheel';

export const WordwallTab: React.FC<Props> = ({ bank, config, deck, onNotify }) => {
  const [subTab, setSubTab] = useState<WwSubTab>('group_sort');
  const [matchNonce, setMatchNonce] = useState(0);
  const [matchLimit, setMatchLimit] = useState(10);

  const groupSorts = useMemo(() => buildWordwallGroupSorts(bank, config), [bank, config]);
  const [selectedMatrixId, setSelectedMatrixId] = useState<string>('');

  useEffect(() => {
    if (groupSorts.length > 0 && !groupSorts.some((g) => g.matrixId === selectedMatrixId)) {
      setSelectedMatrixId(groupSorts[0].matrixId);
    }
  }, [groupSorts, selectedMatrixId]);

  const activeGroupSort =
    groupSorts.find((g) => g.matrixId === selectedMatrixId) ?? groupSorts[0];

  const matchPairs = useMemo(
    () => buildWordwallMatchPairs(bank, config, matchLimit),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bank, config, matchLimit, matchNonce]
  );

  const copyText = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    onNotify(`已複製「${label}」至剪貼簿，可直接貼入 Wordwall！`);
  };

  return (
    <div className="surface-card">
      <div className="subtab-bar" role="tablist" aria-label="Wordwall 遊戲模板">
        <button
          type="button"
          className={`subtab-btn ${subTab === 'group_sort' ? 'active' : ''}`}
          onClick={() => setSubTab('group_sort')}
        >
          1. 分類遊戲（Group sort）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'match_up' ? 'active' : ''}`}
          onClick={() => setSubTab('match_up')}
        >
          2. 配對遊戲（Match up）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'quiz' ? 'active' : ''}`}
          onClick={() => setSubTab('quiz')}
        >
          3. 選擇題搶答（Quiz / Gameshow）
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === 'wheel' ? 'active' : ''}`}
          onClick={() => setSubTab('wheel')}
        >
          4. 轉盤／翻牌（Random wheel）
        </button>
      </div>

      {/* 1. Group Sort */}
      {subTab === 'group_sort' && (
        <div>
          {groupSorts.length === 0 ? (
            <div className="empty-state">
              <h3>目前篩選條件下沒有對比概念矩陣</h3>
              <p>請在左側調整科目、單元或難度範圍。</p>
            </div>
          ) : (
            <>
              <div className="toolbar">
                <div className="toolbar-left" style={{ flex: 1, minWidth: 240 }}>
                  <label htmlFor="ww-matrix-select" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    選擇對比概念矩陣（共 {groupSorts.length} 組）：
                  </label>
                  <select
                    id="ww-matrix-select"
                    className="input-text"
                    style={{ maxWidth: 380 }}
                    value={activeGroupSort?.matrixId ?? ''}
                    onChange={(e) => setSelectedMatrixId(e.target.value)}
                  >
                    {groupSorts.map((g) => (
                      <option key={g.matrixId} value={g.matrixId}>
                        [{g.unitId}] {g.title}（{g.groups.length} 籃）
                      </option>
                    ))}
                  </select>
                </div>
                {activeGroupSort && (
                  <div className="toolbar-right">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        copyText(
                          formatWordwallGroupSortText(activeGroupSort),
                          `Group sort：${activeGroupSort.title}`
                        )
                      }
                    >
                      <Copy size={15} /> 複製分組文字
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        downloadWordwallGroupSortCsv(activeGroupSort);
                        onNotify('已下載 Wordwall 分類表格 CSV');
                      }}
                    >
                      <Download size={15} /> 下載 CSV
                    </button>
                  </div>
                )}
              </div>

              {activeGroupSort && (
                <>
                  <div className="sort-bins">
                    {activeGroupSort.groups.map((grp) => (
                      <div key={grp.name} className="sort-bin">
                        <div className="sort-bin-head">{grp.name}</div>
                        <div className="sort-bin-cards">
                          {grp.cards.map((card, i) => (
                            <div key={i} className="sort-card">
                              {card}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {activeGroupSort.tip && <div className="q-tip">{activeGroupSort.tip}</div>}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* 2. Match Up */}
      {subTab === 'match_up' && (
        <div>
          <div className="toolbar">
            <div className="toolbar-left">
              <label htmlFor="ww-match-count" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                配對組數：
              </label>
              <select
                id="ww-match-count"
                className="q-time-select"
                value={matchLimit}
                onChange={(e) => setMatchLimit(Number(e.target.value))}
              >
                <option value={8}>8 組配對</option>
                <option value={10}>10 組配對</option>
                <option value={12}>12 組配對</option>
                <option value={16}>16 組配對</option>
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setMatchNonce((n) => n + 1)}
              >
                <RefreshCw size={14} /> 重抽配對
              </button>
            </div>
            <div className="toolbar-right">
              <button
                type="button"
                className="btn btn-primary"
                disabled={matchPairs.length === 0}
                onClick={() =>
                  copyText(formatWordwallMatchUpTsv(matchPairs), `Match up（${matchPairs.length}組）`)
                }
              >
                <Copy size={15} /> 一鍵複製兩欄（直接貼進 Wordwall）
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={matchPairs.length === 0}
                onClick={() => {
                  downloadWordwallMatchUpCsv(matchPairs);
                  onNotify('已下載 Wordwall 配對表 CSV');
                }}
              >
                <Download size={15} /> 下載 CSV
              </button>
            </div>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 48 }}>#</th>
                  <th>左欄：關鍵概念（Keyword）</th>
                  <th>右欄：對應特徵／結果（Definition）</th>
                  <th>單元</th>
                </tr>
              </thead>
              <tbody>
                {matchPairs.map((p, idx) => (
                  <tr key={p.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ fontWeight: 700 }}>{p.left}</td>
                    <td>{p.right}</td>
                    <td>
                      <span className="unit-code">{p.unitId}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Quiz / Gameshow */}
      {subTab === 'quiz' && (
        <div>
          <div className="toolbar">
            <div className="toolbar-left">
              <span className="pool-badge">
                直接共用目前抽出的 <strong>{deck.length}</strong> 題（支援 Quiz / Gameshow quiz / Maze chase）
              </span>
            </div>
            <div className="toolbar-right">
              <button
                type="button"
                className="btn btn-primary"
                disabled={deck.length === 0}
                onClick={() => copyText(formatWordwallQuizTsv(deck), 'Wordwall 選擇題 TSV')}
              >
                <Copy size={15} /> 複製試算表格式
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={deck.length === 0}
                onClick={() => {
                  downloadWordwallQuizCsv(deck);
                  onNotify('已下載 Wordwall 選擇題搶答 CSV');
                }}
              >
                <Download size={15} /> 下載 CSV
              </button>
            </div>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>題目</th>
                  <th>選項（粗體為正解）</th>
                </tr>
              </thead>
              <tbody>
                {deck.map((q, idx) => (
                  <tr key={q.uid}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{q.question}</td>
                    <td>
                      {q.options.map((o, oi) => (
                        <span
                          key={oi}
                          style={{
                            display: 'inline-block',
                            marginRight: 10,
                            fontWeight: oi + 1 === q.answer ? 800 : 400,
                            color: oi + 1 === q.answer ? 'var(--teal-600)' : 'inherit',
                          }}
                        >
                          ({oi + 1}) {o}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Random Wheel / Open the Box */}
      {subTab === 'wheel' && (
        <div>
          <div className="toolbar">
            <div className="toolbar-left">
              <span className="pool-badge">
                轉盤／翻牌模式：複製純題幹貼入 Wordwall，右側提供教師口頭解答與別搞混口訣
              </span>
            </div>
            <div className="toolbar-right">
              <button
                type="button"
                className="btn btn-primary"
                disabled={deck.length === 0}
                onClick={() => copyText(formatWordwallWheelText(deck), '轉盤純題幹清單')}
              >
                <Copy size={15} /> 複製純題幹（貼轉盤）
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={deck.length === 0}
                onClick={() => copyText(formatTeacherScriptText(deck), '教師口頭解答對照表')}
              >
                <Copy size={15} /> 複製教師解答表
              </button>
            </div>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 46 }}>#</th>
                  <th>轉盤／翻牌單欄題幹</th>
                  <th>教師口頭解答與別搞混提示</th>
                </tr>
              </thead>
              <tbody>
                {deck.map((q, idx) => (
                  <tr key={q.uid}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ fontWeight: 700 }}>{q.question}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--teal-600)' }}>
                        ➜ {q.options[q.answer - 1]}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {q.tip}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
