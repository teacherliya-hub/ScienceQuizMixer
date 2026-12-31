import {
  ConceptMatrix,
  Difficulty,
  GeneratedQuestion,
  MixerConfig,
  QuizBank,
  WordwallGroupSortItem,
  WordwallMatchPair,
} from '../types/quiz';

const KAHOOT_MAX_OPT = 18;

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function resolveKahootTime(
  mode: MixerConfig['timeMode'],
  difficulty: Difficulty,
  rawSec?: number
): 5 | 10 | 20 | 30 {
  if (mode !== 'auto') return mode;
  // Kahoot official Excel template accepts 5, 10, 20, 30, 60, 90, 120, 240 (NOT 15)
  if (rawSec !== undefined) {
    if (rawSec <= 10) return 10;
    if (rawSec <= 20) return 20;
    return 30;
  }
  if (difficulty === '基礎必搶') return 10;
  return 20;
}

function unitNameLookup(bank: QuizBank): Map<string, string> {
  const map = new Map<string, string>();
  for (const u of bank.units) {
    map.set(u.unit_id, `${u.unit_id} ${u.unit_name}`);
  }
  return map;
}

function matchesFilter(
  subject: string,
  unitId: string,
  crossTopic: string,
  difficulty: Difficulty,
  config: MixerConfig
): boolean {
  if (config.subjects.length > 0 && !config.subjects.includes(subject as never)) {
    return false;
  }
  if (config.difficulties.length > 0 && !config.difficulties.includes(difficulty)) {
    return false;
  }
  if (config.filterMode === 'unit' && config.selectedUnits.length > 0) {
    if (!config.selectedUnits.includes(unitId)) return false;
  }
  if (config.filterMode === 'cross_topic' && config.selectedCrossTopics.length > 0) {
    if (!config.selectedCrossTopics.includes(crossTopic)) return false;
  }
  return true;
}

/**
 * Expands the filtered bank into the full pool of verified combinatorial questions.
 * Every generated question has 100% unique answer guarantees and freshly shuffled options.
 */
export function expandQuestionPool(
  bank: QuizBank,
  config: MixerConfig
): GeneratedQuestion[] {
  const uMap = unitNameLookup(bank);
  const pool: GeneratedQuestion[] = [];

  // 1. Handcrafted Core 4-option MCQs
  if (config.enabledModes.coreMc) {
    for (const q of bank.core_mc) {
      if (!matchesFilter(q.subject, q.unit_id, q.cross_topic, q.difficulty, config)) {
        continue;
      }
      const correctText = q.options[q.answer - 1];
      const shuffledOpts = shuffle([...q.options]);
      const newAns = shuffledOpts.indexOf(correctText) + 1;
      pool.push({
        uid: `${q.q_id}-${Math.random().toString(36).slice(2, 7)}`,
        sourceId: q.q_id,
        conceptKey: q.q_id,
        kind: 'core_mc',
        kindLabel: '核心快選',
        isTF: false,
        subject: q.subject,
        unitId: q.unit_id,
        unitName: uMap.get(q.unit_id) ?? q.unit_id,
        crossTopic: q.cross_topic,
        difficulty: q.difficulty,
        capRefs: q.cap_refs,
        question: q.question,
        options: shuffledOpts,
        answer: newAns,
        timeSec: resolveKahootTime(config.timeMode, q.difficulty, q.time_sec),
        tip: q.tip,
      });
    }
  }

  // 2. Handcrafted True/False Myth-Busters
  if (config.enabledModes.trueFalse) {
    for (const tf of bank.tf_myths) {
      if (!matchesFilter(tf.subject, tf.unit_id, tf.cross_topic, tf.difficulty, config)) {
        continue;
      }
      pool.push({
        uid: `${tf.tf_id}-${Math.random().toString(36).slice(2, 7)}`,
        sourceId: tf.tf_id,
        conceptKey: tf.tf_id,
        kind: 'tf_myth',
        kindLabel: '是非打假',
        isTF: true,
        subject: tf.subject,
        unitId: tf.unit_id,
        unitName: uMap.get(tf.unit_id) ?? tf.unit_id,
        crossTopic: tf.cross_topic,
        difficulty: tf.difficulty,
        capRefs: tf.cap_refs,
        question: tf.statement,
        options: ['正確 (○)', '錯誤 (✕)'],
        answer: tf.is_true ? 1 : 2,
        timeSec: resolveKahootTime(config.timeMode, tf.difficulty, tf.time_sec),
        tip: tf.tip,
      });
    }
  }

  // 3. Combinatorial Concept Matrices
  for (const m of bank.matrices) {
    if (!matchesFilter(m.subject, m.unit, m.cross, m.difficulty, config)) {
      continue;
    }
    const uName = uMap.get(m.unit) ?? m.unit;
    const entities = m.entities;
    const extras = m.extra_entities || [];

    for (let dIdx = 0; dIdx < m.dimensions.length; dIdx++) {
      const dim = m.dimensions[dIdx];
      const vals = dim.values;
      if (vals.length !== entities.length) continue;

      // Ensure strict mutual exclusivity within this dimension
      const uniqueVals = new Set(vals);
      if (uniqueVals.size !== vals.length) continue;

      for (let i = 0; i < entities.length; i++) {
        const ent = entities[i];
        const val = vals[i];
        const conceptKey = `${m.id}::${dIdx}::${i}`;

        // 3A. Ask Entity given Trait
        if (config.enabledModes.matrixSwap) {
          const otherEntities = entities.filter((_, idx) => idx !== i);
          const distractorPool = [...otherEntities, ...extras].filter((x) => x !== ent);
          if (distractorPool.length >= 3) {
            // Prioritize in-matrix contrast entities first, then fill from extra same-domain pool
            const chosenDistractors = [
              ...shuffle(otherEntities),
              ...shuffle(extras),
            ].slice(0, 3);
            const opts = shuffle([ent, ...chosenDistractors]);
            pool.push({
              uid: `${m.id}-E-${dIdx}-${i}-${Math.random().toString(36).slice(2, 6)}`,
              sourceId: m.id,
              matrixId: m.id,
              conceptKey,
              kind: 'matrix_entity',
              kindLabel: '矩陣找對象',
              isTF: false,
              subject: m.subject,
              unitId: m.unit,
              unitName: uName,
              crossTopic: m.cross,
              difficulty: m.difficulty,
              capRefs: m.refs,
              question: `關於「${dim.dim}」，具有「${val}」特徵的是？`,
              options: opts,
              answer: opts.indexOf(ent) + 1,
              timeSec: resolveKahootTime(config.timeMode, m.difficulty),
              tip: m.tip,
            });
          }

          // 3B. Ask Trait given Entity (when matrix has >= 4 mutually exclusive entities)
          if (entities.length >= 4) {
            const otherVals = shuffle(vals.filter((_, idx) => idx !== i)).slice(0, 3);
            const opts = shuffle([val, ...otherVals]);
            pool.push({
              uid: `${m.id}-T-${dIdx}-${i}-${Math.random().toString(36).slice(2, 6)}`,
              sourceId: m.id,
              matrixId: m.id,
              conceptKey,
              kind: 'matrix_trait',
              kindLabel: '矩陣找特徵',
              isTF: false,
              subject: m.subject,
              unitId: m.unit,
              unitName: uName,
              crossTopic: m.cross,
              difficulty: m.difficulty,
              capRefs: m.refs,
              question: `關於「${ent}」的${dim.dim}，何者正確？`,
              options: opts,
              answer: opts.indexOf(val) + 1,
              timeSec: resolveKahootTime(config.timeMode, m.difficulty),
              tip: m.tip,
            });
          }
        }

        // 3C. Auto-synthesized Matrix True / False
        if (config.enabledModes.trueFalse) {
          // True statement
          pool.push({
            uid: `${m.id}-TFT-${dIdx}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            sourceId: m.id,
            matrixId: m.id,
            conceptKey,
            kind: 'tf_matrix',
            kindLabel: '矩陣是非',
            isTF: true,
            subject: m.subject,
            unitId: m.unit,
            unitName: uName,
            crossTopic: m.cross,
            difficulty: m.difficulty,
            capRefs: m.refs,
            question: `「${ent}」的${dim.dim}為「${val}」。`,
            options: ['正確 (○)', '錯誤 (✕)'],
            answer: 1,
            timeSec: resolveKahootTime(config.timeMode, m.difficulty, 10),
            tip: m.tip,
          });

          // Cross-swapped False statement (pick one random wrong counterpart from the same dimension)
          const wrongIndices = entities
            .map((_, idx) => idx)
            .filter((idx) => idx !== i);
          const wIdx = wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
          const wrongVal = vals[wIdx];
          const wrongEnt = entities[wIdx];
          pool.push({
            uid: `${m.id}-TFF-${dIdx}-${i}-${wIdx}-${Math.random().toString(36).slice(2, 6)}`,
            sourceId: m.id,
            matrixId: m.id,
            conceptKey,
            kind: 'tf_matrix',
            kindLabel: '矩陣是非',
            isTF: true,
            subject: m.subject,
            unitId: m.unit,
            unitName: uName,
            crossTopic: m.cross,
            difficulty: m.difficulty === '基礎必搶' ? '迷思陷阱' : m.difficulty,
            capRefs: m.refs,
            question: `「${ent}」的${dim.dim}為「${wrongVal}」。`,
            options: ['正確 (○)', '錯誤 (✕)'],
            answer: 2,
            timeSec: resolveKahootTime(config.timeMode, m.difficulty, 10),
            tip: `正解應為「${val}」（「${wrongVal}」是「${wrongEnt}」的特徵）。${m.tip}`,
          });
        }
      }
    }

    // 3D. 2x2 Dual-Dimension Cartesian Combination (CAP signature style!)
    if (config.enabledModes.matrixCombo && entities.length === 2) {
      const comboDims = m.dimensions.filter((d) => d.combo_ok);
      for (let a = 0; a < comboDims.length; a++) {
        for (let b = a + 1; b < comboDims.length; b++) {
          const d1 = comboDims[a];
          const d2 = comboDims[b];
          const rawOpts = [
            `${d1.values[0]}、${d2.values[0]}`,
            `${d1.values[0]}、${d2.values[1]}`,
            `${d1.values[1]}、${d2.values[0]}`,
            `${d1.values[1]}、${d2.values[1]}`,
          ];
          if (rawOpts.some((o) => o.length > KAHOOT_MAX_OPT)) continue;
          if (new Set(rawOpts).size !== 4) continue;

          for (const targetIdx of [0, 1]) {
            const correctStr = targetIdx === 0 ? rawOpts[0] : rawOpts[3];
            const shuffledOpts = shuffle(rawOpts);
            pool.push({
              uid: `${m.id}-2X2-${a}-${b}-${targetIdx}-${Math.random().toString(36).slice(2, 6)}`,
              sourceId: m.id,
              matrixId: m.id,
              conceptKey: `${m.id}::combo::${a}-${b}-${targetIdx}`,
              kind: 'matrix_combo',
              kindLabel: '雙條件配對',
              isTF: false,
              subject: m.subject,
              unitId: m.unit,
              unitName: uName,
              crossTopic: m.cross,
              difficulty: m.difficulty,
              capRefs: m.refs,
              question: `關於「${entities[targetIdx]}」，下列特徵配對何者正確？`,
              options: shuffledOpts,
              answer: shuffledOpts.indexOf(correctStr) + 1,
              timeSec: resolveKahootTime(config.timeMode, m.difficulty, 20),
              tip: m.tip,
            });
          }
        }
      }
    }
  }

  return pool;
}

/**
 * Draws a balanced, anti-spoiler deduplicated quiz deck from the expanded pool.
 */
export function generateDeck(
  bank: QuizBank,
  config: MixerConfig
): { deck: GeneratedQuestion[]; poolSize: number } {
  const pool = expandQuestionPool(bank, config);
  const shuffled = shuffle(pool);

  // Balance mix: avoid overwhelming deck with auto T/F when MC modes are also on
  const mcCandidates = shuffled.filter((q) => !q.isTF);
  const tfCandidates = shuffled.filter((q) => q.isTF);
  const ordered =
    mcCandidates.length > 0 && tfCandidates.length > 0
      ? interleaveBalanced(mcCandidates, tfCandidates, 0.72)
      : shuffled;

  const deck: GeneratedQuestion[] = [];
  const usedConceptKeys = new Set<string>();
  const matrixCounts = new Map<string, number>();

  for (const q of ordered) {
    if (deck.length >= config.count) break;
    if (usedConceptKeys.has(q.conceptKey)) continue;
    if (q.matrixId) {
      const cnt = matrixCounts.get(q.matrixId) ?? 0;
      if (cnt >= config.maxPerMatrix) continue;
      matrixCounts.set(q.matrixId, cnt + 1);
    }
    usedConceptKeys.add(q.conceptKey);
    deck.push(q);
  }

  return { deck: shuffle(deck), poolSize: pool.length };
}

function interleaveBalanced<T>(primary: T[], secondary: T[], primaryRatio: number): T[] {
  const result: T[] = [];
  let p = 0;
  let s = 0;
  while (p < primary.length || s < secondary.length) {
    if (p < primary.length && (s >= secondary.length || Math.random() < primaryRatio)) {
      result.push(primary[p++]);
    } else if (s < secondary.length) {
      result.push(secondary[s++]);
    }
  }
  return result;
}

/**
 * Replaces a single question in the current deck with a fresh unseen candidate from the same filter pool.
 */
export function drawReplacementQuestion(
  bank: QuizBank,
  config: MixerConfig,
  currentDeck: GeneratedQuestion[],
  replaceIndex: number
): GeneratedQuestion | null {
  const pool = shuffle(expandQuestionPool(bank, config));
  const usedConcepts = new Set(currentDeck.map((q) => q.conceptKey));
  const usedQuestions = new Set(currentDeck.map((q) => q.question));
  const matrixCounts = new Map<string, number>();

  currentDeck.forEach((q, idx) => {
    if (idx !== replaceIndex && q.matrixId) {
      matrixCounts.set(q.matrixId, (matrixCounts.get(q.matrixId) ?? 0) + 1);
    }
  });

  // First try respecting anti-spoiler cap
  for (const cand of pool) {
    if (usedConcepts.has(cand.conceptKey) || usedQuestions.has(cand.question)) continue;
    if (cand.matrixId && (matrixCounts.get(cand.matrixId) ?? 0) >= config.maxPerMatrix) {
      continue;
    }
    return cand;
  }
  // Fallback: any unseen question text
  for (const cand of pool) {
    if (!usedQuestions.has(cand.question)) return cand;
  }
  return null;
}

/**
 * Builds filtered Wordwall Group Sort datasets directly from Concept Matrices.
 */
export function buildWordwallGroupSorts(
  bank: QuizBank,
  config: MixerConfig
): WordwallGroupSortItem[] {
  const uMap = unitNameLookup(bank);
  return bank.matrices
    .filter((m) => matchesFilter(m.subject, m.unit, m.cross, m.difficulty, config))
    .map((m: ConceptMatrix) => ({
      matrixId: m.id,
      title: m.title,
      subject: m.subject,
      unitId: m.unit,
      unitName: uMap.get(m.unit) ?? m.unit,
      difficulty: m.difficulty,
      capRefs: m.refs,
      tip: m.tip,
      groups: m.entities.map((ent, eIdx) => ({
        name: ent,
        cards: m.dimensions.map((d) => `${d.dim}：${d.values[eIdx]}`),
      })),
    }));
}

/**
 * Builds 1-to-1 unique Wordwall Match Up pairs from filtered matrices.
 */
export function buildWordwallMatchPairs(
  bank: QuizBank,
  config: MixerConfig,
  limit = 12
): WordwallMatchPair[] {
  const filtered = bank.matrices.filter((m) =>
    matchesFilter(m.subject, m.unit, m.cross, m.difficulty, config)
  );
  const candidates: WordwallMatchPair[] = [];

  for (const m of filtered) {
    for (let dIdx = 0; dIdx < m.dimensions.length; dIdx++) {
      const dim = m.dimensions[dIdx];
      for (let eIdx = 0; eIdx < m.entities.length; eIdx++) {
        candidates.push({
          id: `${m.id}-${dIdx}-${eIdx}`,
          left: `${m.entities[eIdx]}（${dim.dim}）`,
          right: dim.values[eIdx],
          subject: m.subject,
          unitId: m.unit,
          tip: m.tip,
        });
      }
    }
  }

  const picked: WordwallMatchPair[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();
  const usedMatrix = new Map<string, number>();

  for (const c of shuffle(candidates)) {
    if (picked.length >= limit) break;
    if (usedLeft.has(c.left) || usedRight.has(c.right)) continue;
    const mKey = c.id.split('-').slice(0, 3).join('-');
    const mCnt = usedMatrix.get(mKey) ?? 0;
    if (mCnt >= 2 && filtered.length >= 6) continue;
    usedLeft.add(c.left);
    usedRight.add(c.right);
    usedMatrix.set(mKey, mCnt + 1);
    picked.push(c);
  }

  return picked;
}
