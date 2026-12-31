import React, { useState } from 'react';
import { CloudDownload, ExternalLink, RotateCcw } from 'lucide-react';
import { QuizBank } from '../types/quiz';
import {
  clearCachedBank,
  DEFAULT_MASTER_SHEET_URL,
  loadSavedSyncUrl,
  syncBankFromRemote,
} from '../engine/sheetSync';

interface Props {
  bank: QuizBank;
  isSynced: boolean;
  onBankUpdated: (nextBank: QuizBank, synced: boolean) => void;
  onResetDefault: () => void;
  onNotify: (msg: string) => void;
}

export const SyncTab: React.FC<Props> = ({
  bank,
  isSynced,
  onBankUpdated,
  onResetDefault,
  onNotify,
}) => {
  const [urlInput, setUrlInput] = useState<string>(() => loadSavedSyncUrl());
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSync = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const next = await syncBankFromRemote(urlInput);
      onBankUpdated(next, true);
      onNotify(
        `同步成功！已載入 ${next.matrices.length} 組矩陣、${next.core_mc.length} 題核心快選、${next.tf_myths.length} 題是非迷思`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '同步失敗，請檢查網址與權限');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    clearCachedBank();
    onResetDefault();
    onNotify('已還原為內建最新題庫快照');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="surface-card">
        <div className="toolbar" style={{ marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '1.06rem' }}>
              Google Sheet 題庫母表同步
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              平時免登入即可直接使用內建快照；老師在雲端母表新增或微調概念後，在此一鍵同步即生效。
            </p>
          </div>
          <a
            href={DEFAULT_MASTER_SHEET_URL}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary"
          >
            <ExternalLink size={15} /> 開啟雲端題庫母表
          </a>
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: isSynced ? 'var(--teal-100)' : 'var(--bg-canvas)',
            border: '1px solid var(--border-hairline)',
            fontSize: '0.84rem',
            marginBottom: 14,
          }}
        >
          <strong>目前資料來源：</strong>
          {isSynced
            ? `${bank.meta.sourceLabel ?? 'Google Sheet 同步'}（同步時間：${bank.meta.syncedAt ?? ''}）`
            : `內建預設題庫快照（v${bank.meta.version}）`}
        </div>

        <label
          htmlFor="sync-url-input"
          style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}
        >
          貼上 Google Sheet 網址／ID，或 GAS Web App API 部署網址：
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            id="sync-url-input"
            type="text"
            className="input-text"
            style={{ flex: 1, minWidth: 260 }}
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/... 或 https://script.google.com/macros/s/.../exec"
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading}
            onClick={handleSync}
          >
            <CloudDownload size={16} />
            {loading ? '同步中...' : '立即同步母表'}
          </button>
          {isSynced && (
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              <RotateCcw size={15} /> 還原內建快照
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            style={{
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--diff-myth-bg)',
              color: 'var(--diff-myth-fg)',
              fontSize: '0.83rem',
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}
      </div>

      <div className="surface-card">
        <h3 style={{ margin: '0 0 8px', fontSize: '0.96rem' }}>兩種免後端同步方式</h3>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.75 }}>
          <li>
            <strong>方式 A（最快・免寫程式）</strong>：在雲端母表點「共用」→ 設為「知道連結的任何人均可檢視」，直接貼上試算表網址按「立即同步母表」即可自動讀取四個分頁。
          </li>
          <li>
            <strong>方式 B（試算表維持私人・GAS API）</strong>：開啟試算表 →「擴充功能」→「Apps Script」，貼上 Repo 根目錄的{' '}
            <code>google-apps-script.js</code> 並部署為網頁應用程式（執行身分：我；存取權：所有人），將 <code>.../exec</code> 網址貼入上方同步欄。
          </li>
        </ol>
      </div>
    </div>
  );
};
