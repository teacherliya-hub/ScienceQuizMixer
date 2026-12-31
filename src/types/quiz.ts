export type Subject = '生物' | '理化' | '地科';
export type Difficulty = '基礎必搶' | '迷思陷阱' | '進階應用';
export type QuestionKind =
  | 'core_mc'
  | 'matrix_entity'
  | 'matrix_trait'
  | 'matrix_combo'
  | 'tf_myth'
  | 'tf_matrix';

export interface UnitInfo {
  unit_id: string;
  subject: Subject;
  book: string;
  unit_name: string;
  cross_topic: string;
  priority: string;
}

export interface MatrixDimension {
  dim: string;
  values: string[];
  combo_ok?: boolean;
}

export interface ConceptMatrix {
  id: string;
  title: string;
  subject: Subject;
  unit: string;
  cross: string;
  difficulty: Difficulty;
  refs: string;
  tip: string;
  extra_entities: string[];
  entities: string[];
  dimensions: MatrixDimension[];
}

export interface CoreMC {
  q_id: string;
  subject: Subject;
  unit_id: string;
  cross_topic: string;
  difficulty: Difficulty;
  cap_refs: string;
  question: string;
  options: [string, string, string, string];
  answer: 1 | 2 | 3 | 4;
  time_sec: number;
  tip: string;
}

export interface TFMyth {
  tf_id: string;
  subject: Subject;
  unit_id: string;
  cross_topic: string;
  difficulty: Difficulty;
  cap_refs: string;
  statement: string;
  is_true: boolean;
  time_sec: number;
  tip: string;
}

export interface QuizBank {
  meta: {
    version: string;
    title: string;
    combinatorial_total?: number;
    syncedAt?: string;
    sourceLabel?: string;
  };
  units: UnitInfo[];
  matrices: ConceptMatrix[];
  core_mc: CoreMC[];
  tf_myths: TFMyth[];
}

export interface GeneratedQuestion {
  uid: string;
  sourceId: string;
  matrixId?: string;
  conceptKey: string; // Prevents exact same fact appearing twice (e.g. True + False) in one deck
  kind: QuestionKind;
  kindLabel: string;
  isTF: boolean;
  subject: Subject;
  unitId: string;
  unitName: string;
  crossTopic: string;
  difficulty: Difficulty;
  capRefs: string;
  question: string;
  options: string[]; // 4 options for MC, 2 options ['正確 (○)', '錯誤 (✕)'] for T/F
  answer: number; // 1-based index (Kahoot native)
  timeSec: 5 | 10 | 20 | 30;
  tip: string;
}

export interface MixerConfig {
  subjects: Subject[];
  filterMode: 'unit' | 'cross_topic';
  selectedUnits: string[];
  selectedCrossTopics: string[];
  difficulties: Difficulty[];
  enabledModes: {
    coreMc: boolean;
    matrixSwap: boolean;
    matrixCombo: boolean;
    trueFalse: boolean;
  };
  count: number;
  timeMode: 'auto' | 10 | 20 | 30;
  maxPerMatrix: 1 | 2 | 99;
}

export interface WordwallGroupSortItem {
  matrixId: string;
  title: string;
  subject: Subject;
  unitId: string;
  unitName: string;
  difficulty: Difficulty;
  capRefs: string;
  tip: string;
  groups: { name: string; cards: string[] }[];
}

export interface WordwallMatchPair {
  id: string;
  left: string;
  right: string;
  subject: Subject;
  unitId: string;
  tip: string;
}
