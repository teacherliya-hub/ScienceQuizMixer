import React from 'react';
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { GeneratedQuestion } from '../types/quiz';
import {
  downloadKahootXlsx,
  formatTeacherScriptText,
} from '../engine/exporters';

interface Props {
  deck: GeneratedQuestion[];
  poolSize: number;
  showAnswers: boolean;
  onToggleAnswers: () => void;
  onReplaceOne: (index: number) => void;
  onDeleteOne: (index: number) => void;
  onChangeTime: (index: number, sec: 5 | 10 | 20 | 30) => void;
  onNotify: (msg: string) => void;
}

const subBadge = (s: string) =>
  s === '生物' ? 'badge-bio' : s === '理化' ? 'badge-pc' : 'badge-earth';

const diffBadge = (d: string) =>
  d === '基礎必搶' ? 'badge-basic' : d === '迷思陷阱' ? 'badge-myth' : 'badge-adv';

const LETTERS = ['A', 'B', 'C', 'D'];

export const KahootTab: React.FC<Props> = ({
  deck,
  poolSize,
  showAnswers,
  onToggleAnswers,
  onReplaceOne,
  onDeleteOne,
  onChangeTime,
  onNotify,
}) => {
  const handleDownloadKahoot = () => {
    if (deck.length === 0) return;
    downloadKahootXlsx(deck);
    onNotify(`已下載 Kahoot 官方匯入檔（共 ${deck.length} 題）`);
  };

  const handleCopyScript = async () => {
    if (deck.length === 0) return;
    await navigator.clipboard.writeText(formatTeacherScriptText(deck));
    onNotify('已複製「教師口頭講評題單」至剪貼簿');
  };

  return (
    <>
      <div className="surface-card">
        <div className="toolbar">
          <div className="toolbar-left">
            <span className="pool-badge">
              本場已抽 <strong>{deck.length}</strong> 題（候選組合池 <strong>{poolSize}</strong> 題）
            </span>
          </div>
          <div className="toolbar-right">
            <button
              id="btn-toggle-answers"
              type="button"
              className="btn btn-secondary"
              onClick={onToggleAnswers}
            >
              {showAnswers ? <EyeOff size={15} /> : <Eye size={15} />}
              {showAnswers ? '隱藏答案與講評' : '顯示答案與別搞混'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={deck.length === 0}
              onClick={handleCopyScript}
            >
              <Copy size={15} />
              複製教師講評單
            </button>
            <button
              id="btn-download-kahoot"
              type="button"
              className="btn btn-amber"
              disabled={deck.length === 0}
              onClick={handleDownloadKahoot}
            >
              <Download size={16} />
              下載 Kahoot .xlsx
            </button>
          </div>
        </div>
      </div>

      {deck.length === 0 ? (
        <div className="surface-card empty-state">
          <h3>目前篩選條件下沒有符合的題目</h3>
          <p>請在左側至少勾選一種題型，或放寬科目、單元與難度篩選。</p>
        </div>
      ) : (
        <div className="question-list">
          {deck.map((q, idx) => (
            <article key={q.uid} className="q-card">
              <div className="q-top">
                <div className="q-badges">
                  <span className="q-num">Q{idx + 1}</span>
                  <span className={`badge ${subBadge(q.subject)}`}>{q.subject}</span>
                  <span className="badge badge-neutral">{q.unitName}</span>
                  <span className={`badge ${diffBadge(q.difficulty)}`}>{q.difficulty}</span>
                  <span className="badge badge-neutral">{q.kindLabel}</span>
                  {q.capRefs && (
                    <span className="badge badge-neutral" title="對應歷屆會考出處">
                      會考 {q.capRefs}
                    </span>
                  )}
                </div>

                <div className="q-actions">
                  <select
                    aria-label={`第 ${idx + 1} 題秒數`}
                    className="q-time-select"
                    value={q.timeSec}
                    onChange={(e) =>
                      onChangeTime(idx, Number(e.target.value) as 5 | 10 | 20 | 30)
                    }
                  >
                    <option value={5}>5s</option>
                    <option value={10}>10s</option>
                    <option value={20}>20s</option>
                    <option value={30}>30s</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    title="換一題同條件的組合題"
                    onClick={() => onReplaceOne(idx)}
                  >
                    <RefreshCw size={14} /> 換題
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    title="移除此題"
                    onClick={() => onDeleteOne(idx)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <h3 className="q-text">{q.question}</h3>

              <div className="q-options">
                {q.options.map((opt, oIdx) => {
                  const isCorrect = showAnswers && oIdx + 1 === q.answer;
                  return (
                    <div key={oIdx} className={`q-opt ${isCorrect ? 'correct' : ''}`}>
                      <span className={`opt-dot opt-dot-${oIdx + 1}`}>
                        {q.isTF ? (oIdx === 0 ? '○' : '✕') : LETTERS[oIdx]}
                      </span>
                      <span>{opt}</span>
                    </div>
                  );
                })}
              </div>

              {showAnswers && q.tip && <div className="q-tip">{q.tip}</div>}
            </article>
          ))}
        </div>
      )}
    </>
  );
};
