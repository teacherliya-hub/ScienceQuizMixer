import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { QuizBank } from '../types/quiz';

interface Props {
  bank: QuizBank;
  totalCombinatorial: number;
}

export const OverviewTab: React.FC<Props> = ({ bank, totalCombinatorial }) => {
  const [keyword, setKeyword] = useState('');
  const [section, setSection] = useState<'matrices' | 'core' | 'tf'>('matrices');

  const q = keyword.trim().toLowerCase();

  const filteredMatrices = useMemo(() => {
    if (!q) return bank.matrices;
    return bank.matrices.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.unit.toLowerCase().includes(q) ||
        m.cross.toLowerCase().includes(q) ||
        m.entities.some((e) => e.toLowerCase().includes(q)) ||
        m.tip.toLowerCase().includes(q)
    );
  }, [bank.matrices, q]);

  const filteredCore = useMemo(() => {
    if (!q) return bank.core_mc;
    return bank.core_mc.filter(
      (c) =>
        c.question.toLowerCase().includes(q) ||
        c.unit_id.toLowerCase().includes(q) ||
        c.tip.toLowerCase().includes(q)
    );
  }, [bank.core_mc, q]);

  const filteredTf = useMemo(() => {
    if (!q) return bank.tf_myths;
    return bank.tf_myths.filter(
      (t) =>
        t.statement.toLowerCase().includes(q) ||
        t.unit_id.toLowerCase().includes(q) ||
        t.tip.toLowerCase().includes(q)
    );
  }, [bank.tf_myths, q]);

  return (
    <div className="surface-card">
      <div className="kpi-strip">
        <div className="kpi-box">
          <div className="kpi-val">{totalCombinatorial}</div>
          <div className="kpi-label">全庫可排列組合總題數</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-val">{bank.units.length}</div>
          <div className="kpi-label">涵蓋會考核心單元</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-val">{bank.matrices.length}</div>
          <div className="kpi-label">對比概念矩陣（Group sort）</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-val">{bank.core_mc.length}</div>
          <div className="kpi-label">精選核心四選一</div>
        </div>
        <div className="kpi-box">
          <div className="kpi-val">{bank.tf_myths.length}</div>
          <div className="kpi-label">高頻是非迷思打假</div>
        </div>
      </div>

      <div className="toolbar" style={{ marginBottom: 12 }}>
        <div className="subtab-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`subtab-btn ${section === 'matrices' ? 'active' : ''}`}
            onClick={() => setSection('matrices')}
          >
            對比概念矩陣 ({filteredMatrices.length})
          </button>
          <button
            type="button"
            className={`subtab-btn ${section === 'core' ? 'active' : ''}`}
            onClick={() => setSection('core')}
          >
            核心快選 ({filteredCore.length})
          </button>
          <button
            type="button"
            className={`subtab-btn ${section === 'tf' ? 'active' : ''}`}
            onClick={() => setSection('tf')}
          >
            是非迷思 ({filteredTf.length})
          </button>
        </div>

        <div style={{ position: 'relative', minWidth: 240, flex: '0 1 300px' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 11,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
            }}
          />
          <input
            type="search"
            className="input-text"
            style={{ paddingLeft: 34 }}
            placeholder="搜尋概念、單元代碼、關鍵字..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
      </div>

      {section === 'matrices' && (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>代碼</th>
                <th>單元</th>
                <th>矩陣主題</th>
                <th>對比對象</th>
                <th>比較維度</th>
                <th>會考出處</th>
              </tr>
            </thead>
            <tbody>
              {filteredMatrices.map((m) => (
                <tr key={m.id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{m.id}</td>
                  <td>
                    <span className="unit-code">{m.unit}</span>
                  </td>
                  <td style={{ fontWeight: 700 }}>{m.title}</td>
                  <td>{m.entities.join(' ／ ')}</td>
                  <td>{m.dimensions.map((d) => d.dim).join('、')}</td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{m.refs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === 'core' && (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>代碼</th>
                <th>單元</th>
                <th>題目與正解</th>
                <th>難度</th>
                <th>會考出處</th>
              </tr>
            </thead>
            <tbody>
              {filteredCore.map((c) => (
                <tr key={c.q_id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{c.q_id}</td>
                  <td>
                    <span className="unit-code">{c.unit_id}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{c.question}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--teal-600)', marginTop: 2 }}>
                      正解：{c.options[c.answer - 1]}
                    </div>
                  </td>
                  <td>{c.difficulty}</td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{c.cap_refs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === 'tf' && (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>代碼</th>
                <th>單元</th>
                <th>迷思／概念判斷句</th>
                <th>正解</th>
                <th>會考出處</th>
              </tr>
            </thead>
            <tbody>
              {filteredTf.map((t) => (
                <tr key={t.tf_id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{t.tf_id}</td>
                  <td>
                    <span className="unit-code">{t.unit_id}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{t.statement}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {t.tip}
                    </div>
                  </td>
                  <td style={{ fontWeight: 800, color: t.is_true ? 'var(--teal-600)' : 'var(--diff-myth-fg)' }}>
                    {t.is_true ? '○ 正確' : '✕ 錯誤'}
                  </td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{t.cap_refs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
