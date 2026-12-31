import {
  ConceptMatrix,
  CoreMC,
  Difficulty,
  QuizBank,
  Subject,
  TFMyth,
  UnitInfo,
} from '../types/quiz';

export const DEFAULT_MASTER_SHEET_ID =
  '1iZGRbeyKj2fBD2WpjInf8KTaf0cpnn4c9iGm7JUmbdE';
export const DEFAULT_MASTER_SHEET_URL = `https://docs.google.com/spreadsheets/d/${DEFAULT_MASTER_SHEET_ID}/edit`;

const STORAGE_BANK_KEY = 'science_quiz_mixer_synced_bank_v1';
const STORAGE_URL_KEY = 'science_quiz_mixer_sync_url_v1';

export function loadSavedSyncUrl(): string {
  try {
    return localStorage.getItem(STORAGE_URL_KEY) ?? DEFAULT_MASTER_SHEET_URL;
  } catch {
    return DEFAULT_MASTER_SHEET_URL;
  }
}

export function saveSyncUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_URL_KEY, url);
  } catch {
    // ignore storage quota issues
  }
}

export function loadCachedBank(): QuizBank | null {
  try {
    const raw = localStorage.getItem(STORAGE_BANK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuizBank;
    if (!parsed?.units?.length || !parsed?.matrices?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedBank(bank: QuizBank): void {
  try {
    localStorage.setItem(STORAGE_BANK_KEY, JSON.stringify(bank));
  } catch {
    // ignore
  }
}

export function clearCachedBank(): void {
  try {
    localStorage.removeItem(STORAGE_BANK_KEY);
  } catch {
    // ignore
  }
}

/** RFC 4180 CSV parser handling quoted commas and newlines */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r') {
        continue;
      } else if (ch === '\n') {
        row.push(cell.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function rowsToObjects(rows: string[][]): Record<string, string>[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (r[idx] ?? '').trim();
    });
    return obj;
  });
}

function reconstructMatrices(flatRows: Record<string, string>[]): ConceptMatrix[] {
  const grouped = new Map<
    string,
    {
      meta: Record<string, string>;
      entitiesOrder: string[];
      dimOrder: string[];
      dimCombo: Map<string, boolean>;
      cellMap: Map<string, Map<string, string>>;
    }
  >();

  for (const r of flatRows) {
    const id = r.matrix_id;
    if (!id || !r.entity || !r.dimension || !r.trait) continue;
    let g = grouped.get(id);
    if (!g) {
      g = {
        meta: r,
        entitiesOrder: [],
        dimOrder: [],
        dimCombo: new Map(),
        cellMap: new Map(),
      };
      grouped.set(id, g);
    }
    if (!g.entitiesOrder.includes(r.entity)) g.entitiesOrder.push(r.entity);
    if (!g.dimOrder.includes(r.dimension)) g.dimOrder.push(r.dimension);
    if (r.combo_ok?.toUpperCase() === 'Y') g.dimCombo.set(r.dimension, true);
    let dMap = g.cellMap.get(r.dimension);
    if (!dMap) {
      dMap = new Map();
      g.cellMap.set(r.dimension, dMap);
    }
    dMap.set(r.entity, r.trait);
  }

  const result: ConceptMatrix[] = [];
  for (const [id, g] of grouped.entries()) {
    const dims = g.dimOrder
      .map((dimName) => {
        const dMap = g.cellMap.get(dimName)!;
        const values = g.entitiesOrder.map((e) => dMap.get(e) ?? '');
        if (values.some((v) => !v)) return null;
        return {
          dim: dimName,
          values,
          combo_ok: g.dimCombo.get(dimName) ?? false,
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null);

    if (g.entitiesOrder.length < 2 || dims.length === 0) continue;

    result.push({
      id,
      title: g.meta.matrix_title || id,
      subject: (g.meta.subject as Subject) || '生物',
      unit: g.meta.unit_id || 'B1',
      cross: g.meta.cross_topic || '',
      difficulty: (g.meta.difficulty as Difficulty) || '基礎必搶',
      refs: g.meta.cap_refs || '',
      tip: g.meta.tip || '',
      extra_entities: g.meta.extra_entities
        ? g.meta.extra_entities.split('|').map((s) => s.trim()).filter(Boolean)
        : [],
      entities: g.entitiesOrder,
      dimensions: dims,
    });
  }
  return result;
}

export function extractSheetId(input: string): string | null {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9-_]{25,}$/.test(trimmed)) return trimmed;
  return null;
}

async function fetchTabCsv(sheetId: string, tabName: string): Promise<Record<string, string>[]> {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`無法讀取分頁「${tabName}」（HTTP ${res.status}）`);
  }
  const text = await res.text();
  if (text.trim().startsWith('<!DOCTYPE') || text.includes('ServiceLogin')) {
    throw new Error(
      '試算表目前為私人權限：請將試算表設為「知道連結的任何人均可檢視」，或改用 GAS Web App API 網址同步。'
    );
  }
  return rowsToObjects(parseCsv(text));
}

/**
 * Syncs from either a GAS Web App JSON endpoint OR a Google Sheet URL/ID (direct GViz CSV).
 */
export async function syncBankFromRemote(inputUrlOrId: string): Promise<QuizBank> {
  const trimmed = inputUrlOrId.trim();
  if (!trimmed) throw new Error('請輸入 Google Sheet 網址／ID 或 GAS Web App 網址');

  let unitObjs: Record<string, string>[];
  let matrixFlat: Record<string, string>[];
  let mcObjs: Record<string, string>[];
  let tfObjs: Record<string, string>[];
  let sourceLabel = 'Google Sheet 同步';

  if (trimmed.includes('script.google.com/macros/')) {
    sourceLabel = 'GAS API 同步';
    const res = await fetch(trimmed);
    if (!res.ok) throw new Error(`GAS API 連線失敗（HTTP ${res.status}）`);
    const data = await res.json();
    unitObjs = data.units ?? [];
    matrixFlat = data.matrices ?? [];
    mcObjs = data.core_mc ?? [];
    tfObjs = data.tf_myths ?? [];
  } else {
    const sheetId = extractSheetId(trimmed);
    if (!sheetId) {
      throw new Error('無法辨識試算表網址或 ID，請貼上完整 Google Sheet 網址或 GAS 部署網址');
    }
    [unitObjs, matrixFlat, mcObjs, tfObjs] = await Promise.all([
      fetchTabCsv(sheetId, '單元與主題索引'),
      fetchTabCsv(sheetId, '對比概念矩陣'),
      fetchTabCsv(sheetId, '核心快選題庫'),
      fetchTabCsv(sheetId, '是非迷思題庫'),
    ]);
  }

  const units: UnitInfo[] = unitObjs
    .filter((r) => r.unit_id)
    .map((r) => ({
      unit_id: r.unit_id,
      subject: (r.subject as Subject) || '生物',
      book: r.book || '',
      unit_name: r.unit_name || r.unit_id,
      cross_topic: r.cross_topic || '',
      priority: r.priority || '★★★★☆',
    }));

  const matrices = reconstructMatrices(matrixFlat);

  const core_mc: CoreMC[] = mcObjs
    .filter((r) => r.q_id && r.question && r.opt1 && r.opt2 && r.opt3 && r.opt4)
    .map((r) => ({
      q_id: r.q_id,
      subject: (r.subject as Subject) || '生物',
      unit_id: r.unit_id || 'B1',
      cross_topic: r.cross_topic || '',
      difficulty: (r.difficulty as Difficulty) || '基礎必搶',
      cap_refs: r.cap_refs || '',
      question: r.question,
      options: [r.opt1, r.opt2, r.opt3, r.opt4],
      answer: (Math.min(4, Math.max(1, Number(r.answer) || 1)) as 1 | 2 | 3 | 4),
      time_sec: Number(r.time_sec) || 15,
      tip: r.tip || '',
    }));

  const tf_myths: TFMyth[] = tfObjs
    .filter((r) => r.tf_id && r.statement)
    .map((r) => ({
      tf_id: r.tf_id,
      subject: (r.subject as Subject) || '生物',
      unit_id: r.unit_id || 'B1',
      cross_topic: r.cross_topic || '',
      difficulty: (r.difficulty as Difficulty) || '迷思陷阱',
      cap_refs: r.cap_refs || '',
      statement: r.statement,
      is_true: r.is_true === '正確' || r.is_true?.toLowerCase() === 'true' || r.is_true === 'O',
      time_sec: Number(r.time_sec) || 10,
      tip: r.tip || '',
    }));

  if (units.length === 0 || (matrices.length === 0 && core_mc.length === 0)) {
    throw new Error('讀取成功但未找到有效題庫列，請確認試算表四個分頁名稱與欄位標題未更改。');
  }

  const syncedBank: QuizBank = {
    meta: {
      version: 'synced',
      title: '自然會考概念搶答題庫母表（即時同步）',
      syncedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
      sourceLabel,
    },
    units,
    matrices,
    core_mc,
    tf_myths,
  };

  saveCachedBank(syncedBank);
  saveSyncUrl(trimmed);
  return syncedBank;
}
