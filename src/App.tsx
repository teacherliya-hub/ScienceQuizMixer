import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  FlaskConical,
  Grid2x2,
  Layers,
  Zap,
} from 'lucide-react';
import builtInBankJson from './data/bank.json';
import { GeneratedQuestion, MixerConfig, QuizBank } from './types/quiz';
import {
  drawReplacementQuestion,
  expandQuestionPool,
  generateDeck,
} from './engine/mixer';
import {
  DEFAULT_MASTER_SHEET_URL,
  loadCachedBank,
} from './engine/sheetSync';
import { ControlSidebar } from './components/ControlSidebar';
import { KahootTab } from './components/KahootTab';
import { WordwallTab } from './components/WordwallTab';
import { OverviewTab } from './components/OverviewTab';
import { SyncTab } from './components/SyncTab';

const DEFAULT_BANK = builtInBankJson as unknown as QuizBank;

const INITIAL_CONFIG: MixerConfig = {
  subjects: ['生物', '理化', '地科'],
  filterMode: 'unit',
  selectedUnits: [],
  selectedCrossTopics: [],
  difficulties: ['基礎必搶', '迷思陷阱', '進階應用'],
  enabledModes: {
    coreMc: true,
    matrixSwap: true,
    matrixCombo: true,
    trueFalse: true,
  },
  count: 15,
  timeMode: 'auto',
  maxPerMatrix: 1,
};

type MainTab = 'kahoot' | 'wordwall' | 'overview' | 'sync';

export const App: React.FC = () => {
  const [bank, setBank] = useState<QuizBank>(() => loadCachedBank() ?? DEFAULT_BANK);
  const [isSynced, setIsSynced] = useState<boolean>(() => loadCachedBank() !== null);
  const [config, setConfig] = useState<MixerConfig>(INITIAL_CONFIG);
  const [activeTab, setActiveTab] = useState<MainTab>('kahoot');
  const [showAnswers, setShowAnswers] = useState<boolean>(true);
  const [toast, setToast] = useState<string>('');

  const [deckState, setDeckState] = useState<{
    deck: GeneratedQuestion[];
    poolSize: number;
  }>(() => generateDeck(loadCachedBank() ?? DEFAULT_BANK, INITIAL_CONFIG));

  const totalCombinatorial = useMemo(() => {
    const fullPool = expandQuestionPool(bank, {
      ...INITIAL_CONFIG,
      subjects: ['生物', '理化', '地科'],
      selectedUnits: [],
      selectedCrossTopics: [],
      difficulties: ['基礎必搶', '迷思陷阱', '進階應用'],
      enabledModes: {
        coreMc: true,
        matrixSwap: true,
        matrixCombo: true,
        trueFalse: true,
      },
    });
    return fullPool.length;
  }, [bank]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const regenerate = useCallback(
    (targetBank: QuizBank, targetConfig: MixerConfig) => {
      setDeckState(generateDeck(targetBank, targetConfig));
    },
    []
  );

  const handleConfigChange = (next: MixerConfig) => {
    setConfig(next);
    regenerate(bank, next);
  };

  const handleReshuffle = () => {
    regenerate(bank, config);
    notify('已完成新一輪概念排列組合與選項洗牌！');
  };

  const handleReplaceOne = (idx: number) => {
    const replacement = drawReplacementQuestion(bank, config, deckState.deck, idx);
    if (!replacement) {
      notify('目前篩選條件下已無其他未重複候選題');
      return;
    }
    const nextDeck = [...deckState.deck];
    nextDeck[idx] = replacement;
    setDeckState({ ...deckState, deck: nextDeck });
    notify(`已為第 ${idx + 1} 題換入新組合題`);
  };

  const handleDeleteOne = (idx: number) => {
    setDeckState({
      ...deckState,
      deck: deckState.deck.filter((_, i) => i !== idx),
    });
  };

  const handleChangeTime = (idx: number, sec: 5 | 10 | 20 | 30) => {
    const nextDeck = [...deckState.deck];
    nextDeck[idx] = { ...nextDeck[idx], timeSec: sec };
    setDeckState({ ...deckState, deck: nextDeck });
  };

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <FlaskConical size={20} />
            </div>
            <div>
              <h1 className="brand-title">自然會考概念搶答組題器</h1>
              <p className="brand-sub">
                103–115 歷屆高頻概念排列組合 × Kahoot .xlsx × Wordwall 四大模板
              </p>
            </div>
          </div>

          <div className="header-meta">
            <span className="stat-chip">
              全庫組合池 <strong>{totalCombinatorial}</strong> 題
            </span>
            <span className={`stat-chip ${isSynced ? 'synced' : ''}`}>
              {isSynced ? '已同步 Google Sheet' : '內建快照（免登入即用）'}
            </span>
            <a
              href={DEFAULT_MASTER_SHEET_URL}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
              style={{ padding: '6px 11px', fontSize: '0.8rem' }}
            >
              <ExternalLink size={14} /> 題庫母表
            </a>
          </div>
        </div>
      </header>

      <main className="app-shell">
        <ControlSidebar
          bank={bank}
          config={config}
          poolSize={deckState.poolSize}
          onChange={handleConfigChange}
          onReshuffle={handleReshuffle}
        />

        <section className="workspace" aria-label="組題與匯出工作區">
          <nav className="nav-tabs" role="tablist">
            <button
              id="tab-kahoot"
              type="button"
              role="tab"
              aria-selected={activeTab === 'kahoot'}
              className={`nav-tab ${activeTab === 'kahoot' ? 'active' : ''}`}
              onClick={() => setActiveTab('kahoot')}
            >
              <Zap size={16} /> Kahoot 搶答出題 ({deckState.deck.length})
            </button>
            <button
              id="tab-wordwall"
              type="button"
              role="tab"
              aria-selected={activeTab === 'wordwall'}
              className={`nav-tab ${activeTab === 'wordwall' ? 'active' : ''}`}
              onClick={() => setActiveTab('wordwall')}
            >
              <Grid2x2 size={16} /> Wordwall 四大模板
            </button>
            <button
              id="tab-overview"
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              className={`nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <Layers size={16} /> 概念矩陣總覽
            </button>
            <button
              id="tab-sync"
              type="button"
              role="tab"
              aria-selected={activeTab === 'sync'}
              className={`nav-tab ${activeTab === 'sync' ? 'active' : ''}`}
              onClick={() => setActiveTab('sync')}
            >
              <Cloud size={16} /> Google Sheet 同步
            </button>
          </nav>

          {activeTab === 'kahoot' && (
            <KahootTab
              deck={deckState.deck}
              poolSize={deckState.poolSize}
              showAnswers={showAnswers}
              onToggleAnswers={() => setShowAnswers((s) => !s)}
              onReplaceOne={handleReplaceOne}
              onDeleteOne={handleDeleteOne}
              onChangeTime={handleChangeTime}
              onNotify={notify}
            />
          )}

          {activeTab === 'wordwall' && (
            <WordwallTab
              bank={bank}
              config={config}
              deck={deckState.deck}
              onNotify={notify}
            />
          )}

          {activeTab === 'overview' && (
            <OverviewTab bank={bank} totalCombinatorial={totalCombinatorial} />
          )}

          {activeTab === 'sync' && (
            <SyncTab
              bank={bank}
              isSynced={isSynced}
              onBankUpdated={(nextBank, synced) => {
                setBank(nextBank);
                setIsSynced(synced);
                regenerate(nextBank, config);
              }}
              onResetDefault={() => {
                setBank(DEFAULT_BANK);
                setIsSynced(false);
                regenerate(DEFAULT_BANK, config);
              }}
              onNotify={notify}
            />
          )}
        </section>
      </main>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={17} />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
};

export default App;
