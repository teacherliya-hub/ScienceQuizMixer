#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
驗證並編譯國中自然會考（103–115）概念矩陣、核心快選與是非迷思題庫。
輸出：
1. src/data/bank.json（供網頁組題器內建快照使用）
2. sheets_export/*.csv 與 batch_write.json（供 Google Sheet 母表寫入）
"""

import csv
import itertools
import json
import os
import re
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

from data_bio import BIO_UNITS, BIO_MATRICES, BIO_CORE_MC, BIO_TF
from data_physchem import PC_UNITS, PC_MATRICES, PC_CORE_MC, PC_TF
from data_earth import EARTH_UNITS, EARTH_MATRICES, EARTH_CORE_MC, EARTH_TF

BANNED_TERMS = ["為了", "想要", "高等", "低等", "進化"]
RAW_FORMULA_RE = re.compile(
    r"(?:CO2|H2O|O2|N2|H2|SO2|H2SO4|CaCO3|NaHCO3|C6H12O6|C4H6O5|C2H5OH|CH4|NH3|Ca2\+|Cl-|H\+|OH-)"
)

MAX_Q_CHARS = 44  # Strictly ≤ 40 CJK + minor punctuation/spaces; well under Kahoot 120
MAX_OPT_CHARS = 18  # Concise ≤ 15 CJK + short unit/parens; well under Kahoot 75


def cjk_len(text: str) -> int:
    return sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")


def check_text(label: str, text: str, errors: list[str], max_total: int | None = None):
    for bad in BANNED_TERMS:
        if bad in text:
            errors.append(f"[科學嚴謹禁詞 '{bad}'] {label}: {text}")
    m = RAW_FORMULA_RE.search(text)
    if m:
        errors.append(f"[未轉 Unicode 化學式 '{m.group(0)}'] {label}: {text}")
    if max_total is not None and len(text) > max_total:
        errors.append(f"[長度超標 {len(text)}>{max_total}] {label}: {text}")


def simulate_combinatorial_yield(matrices: list[dict], core_mc: list[tuple], tf_list: list[tuple], errors: list[str]):
    counts = {
        "matrix_ask_entity": 0,
        "matrix_ask_trait": 0,
        "matrix_2x2_combo": 0,
        "matrix_tf_true": 0,
        "matrix_tf_false": 0,
        "core_mc": len(core_mc),
        "handcrafted_tf": len(tf_list),
    }

    for m in matrices:
        mid = m["id"]
        entities = m["entities"]
        extras = m.get("extra_entities", [])
        if len(set(entities)) != len(entities):
            errors.append(f"[重複 entity] {mid}")
        if set(entities) & set(extras):
            errors.append(f"[entity 與 extra_entities 重疊] {mid}")
        if len(entities) + len(extras) < 4:
            errors.append(f"[選項池不足 4 個] {mid}: {entities} + {extras}")

        check_text(f"{mid}.title", m["title"], errors)
        check_text(f"{mid}.tip", m["tip"], errors)
        for e in entities + extras:
            check_text(f"{mid}.entity", e, errors, max_total=MAX_OPT_CHARS)

        dims = m["dimensions"]
        for d in dims:
            vals = d["values"]
            if len(vals) != len(entities):
                errors.append(f"[維度長度不符] {mid}.{d['dim']}")
                continue
            if len(set(vals)) != len(vals):
                errors.append(f"[維度特徵非互斥] {mid}.{d['dim']}: {vals}")
            for i, v in enumerate(vals):
                check_text(f"{mid}.{d['dim']}[{i}]", v, errors, max_total=MAX_OPT_CHARS)
                # 1. Ask Entity
                q_ent = f"關於「{d['dim']}」，具有「{v}」特徵的是？"
                check_text(f"{mid}.ask_entity", q_ent, errors, max_total=MAX_Q_CHARS)
                counts["matrix_ask_entity"] += 1

                # 2. Ask Trait (when 4 entities)
                if len(entities) >= 4:
                    q_tr = f"關於「{entities[i]}」的{d['dim']}，何者正確？"
                    check_text(f"{mid}.ask_trait", q_tr, errors, max_total=MAX_Q_CHARS)
                    counts["matrix_ask_trait"] += 1

                # 3. Matrix True statement
                s_true = f"「{entities[i]}」的{d['dim']}為「{v}」。"
                check_text(f"{mid}.tf_true", s_true, errors, max_total=MAX_Q_CHARS)
                counts["matrix_tf_true"] += 1

                # 4. Matrix False statement (swap with other entities)
                for j, v_other in enumerate(vals):
                    if j != i:
                        s_false = f"「{entities[i]}」的{d['dim']}為「{v_other}」。"
                        check_text(f"{mid}.tf_false", s_false, errors, max_total=MAX_Q_CHARS)
                        counts["matrix_tf_false"] += 1

        # 5. 2x2 Dual-Dimension Combo (for 2-entity matrices with combo_ok dims)
        if len(entities) == 2:
            combo_dims = [d for d in dims if d.get("combo_ok")]
            for d1, d2 in itertools.combinations(combo_dims, 2):
                for idx in (0, 1):
                    opts = [
                        f"{d1['values'][0]}、{d2['values'][0]}",
                        f"{d1['values'][0]}、{d2['values'][1]}",
                        f"{d1['values'][1]}、{d2['values'][0]}",
                        f"{d1['values'][1]}、{d2['values'][1]}",
                    ]
                    if all(len(o) <= MAX_OPT_CHARS for o in opts) and len(set(opts)) == 4:
                        q_combo = f"關於「{entities[idx]}」，下列特徵配對何者正確？"
                        check_text(f"{mid}.combo", q_combo, errors, max_total=MAX_Q_CHARS)
                        counts["matrix_2x2_combo"] += 1

    return counts


def main():
    all_units = BIO_UNITS + PC_UNITS + EARTH_UNITS
    all_matrices = BIO_MATRICES + PC_MATRICES + EARTH_MATRICES
    all_core_mc = BIO_CORE_MC + PC_CORE_MC + EARTH_CORE_MC
    all_tf = BIO_TF + PC_TF + EARTH_TF

    unit_map = {u[0]: {"unit_id": u[0], "subject": u[1], "book": u[2], "unit_name": u[3], "cross_topic": u[4], "priority": u[5]} for u in all_units}
    errors: list[str] = []

    with open(os.path.join(SCRIPT_DIR, "verified_111_115_refs.json"), encoding="utf-8") as f:
        verified_refs = json.load(f)

    def check_refs(label: str, refs_str: str):
        tokens = [t.strip() for t in refs_str.split(",") if t.strip()]
        if not tokens:
            errors.append(f"[缺少實證會考題號] {label}")
            return
        for tok in tokens:
            if tok not in verified_refs:
                errors.append(f"[未核實會考題號 '{tok}'] {label}（僅允許 111–115 真實 250 題庫題號）")

    # Validate Core MC
    seen_qids = set()
    core_mc_objs = []
    for row in all_core_mc:
        qid, unit_id, cross, diff, refs, question, opts, ans, tsec, tip = row
        if qid in seen_qids:
            errors.append(f"[重複 q_id] {qid}")
        seen_qids.add(qid)
        if unit_id not in unit_map:
            errors.append(f"[未知 unit_id] {qid}: {unit_id}")
        if len(opts) != 4 or len(set(opts)) != 4:
            errors.append(f"[選項不足或重複] {qid}: {opts}")
        if ans not in (1, 2, 3, 4):
            errors.append(f"[無效答案索引] {qid}: {ans}")
        check_refs(qid, refs)
        check_text(f"{qid}.q", question, errors, max_total=MAX_Q_CHARS)
        for idx, o in enumerate(opts, 1):
            check_text(f"{qid}.opt{idx}", o, errors, max_total=MAX_OPT_CHARS)
        check_text(f"{qid}.tip", tip, errors)
        core_mc_objs.append({
            "q_id": qid,
            "subject": unit_map[unit_id]["subject"],
            "unit_id": unit_id,
            "cross_topic": cross,
            "difficulty": diff,
            "cap_refs": refs,
            "question": question,
            "options": opts,
            "answer": ans,
            "time_sec": tsec,
            "tip": tip,
        })

    # Validate TF
    seen_tfids = set()
    tf_objs = []
    for row in all_tf:
        tfid, unit_id, cross, diff, refs, stmt, is_true, tsec, tip = row
        if tfid in seen_tfids:
            errors.append(f"[重複 tf_id] {tfid}")
        seen_tfids.add(tfid)
        if unit_id not in unit_map:
            errors.append(f"[未知 unit_id] {tfid}: {unit_id}")
        check_refs(tfid, refs)
        check_text(f"{tfid}.stmt", stmt, errors, max_total=MAX_Q_CHARS)
        check_text(f"{tfid}.tip", tip, errors)
        tf_objs.append({
            "tf_id": tfid,
            "subject": unit_map[unit_id]["subject"],
            "unit_id": unit_id,
            "cross_topic": cross,
            "difficulty": diff,
            "cap_refs": refs,
            "statement": stmt,
            "is_true": is_true,
            "time_sec": tsec,
            "tip": tip,
        })

    # Validate Matrices & compute combinatorial yield
    for m in all_matrices:
        if m["unit"] not in unit_map:
            errors.append(f"[未知 unit_id] {m['id']}: {m['unit']}")
        check_refs(m["id"], m["refs"])

    counts = simulate_combinatorial_yield(all_matrices, all_core_mc, all_tf, errors)

    if errors:
        print(f"❌ 驗證發現 {len(errors)} 項錯誤：")
        for e in errors:
            print("  -", e)
        sys.exit(1)

    total_combo = sum(counts.values())
    print("✅ 全題庫驗證 100% 通過！（零禁詞、零未轉化學式、零重複選項、全數符合閃電搶答字數規範）")
    print(f"   單元總數：{len(all_units)}（生物 {len(BIO_UNITS)} / 理化 {len(PC_UNITS)} / 地科 {len(EARTH_UNITS)}）")
    print(f"   對比概念矩陣：{len(all_matrices)} 組（生物 {len(BIO_MATRICES)} / 理化 {len(PC_MATRICES)} / 地科 {len(EARTH_MATRICES)}）")
    print(f"   核心快選題：{len(core_mc_objs)} 題 | 是非迷思題：{len(tf_objs)} 題")
    print(f"   排列組合可產生獨立不重複題數總計：{total_combo} 題")
    for k, v in counts.items():
        print(f"     · {k}: {v}")

    # Build flat matrix rows for Google Sheets (easy for teachers to read/edit)
    matrix_rows = []
    for m in all_matrices:
        extra_str = "|".join(m.get("extra_entities", []))
        for d in m["dimensions"]:
            for ent, val in zip(m["entities"], d["values"]):
                matrix_rows.append([
                    m["id"], m["title"], m["subject"], m["unit"], m["cross"],
                    m["difficulty"], m["refs"], ent, d["dim"], val,
                    "Y" if d.get("combo_ok") else "N", extra_str, m["tip"]
                ])

    # Export JSON snapshot for Web App
    data_dir = os.path.join(REPO_ROOT, "src", "data")
    os.makedirs(data_dir, exist_ok=True)
    bank_json = {
        "meta": {
            "version": "1.1.0",
            "title": "國中自然會考（111–115 實證版）高頻概念搶答題庫母表",
            "combinatorial_total": total_combo,
            "counts": counts,
        },
        "units": list(unit_map.values()),
        "matrices": all_matrices,
        "core_mc": core_mc_objs,
        "tf_myths": tf_objs,
    }
    with open(os.path.join(data_dir, "bank.json"), "w", encoding="utf-8") as f:
        json.dump(bank_json, f, ensure_ascii=False, indent=2)

    # Export Google Sheets CSVs & batch JSON
    sheets_dir = os.path.join(REPO_ROOT, "sheets_export")
    os.makedirs(sheets_dir, exist_ok=True)

    tables = {
        "單元與主題索引": {
            "filename": "units.csv",
            "headers": ["unit_id", "subject", "book", "unit_name", "cross_topic", "priority"],
            "rows": [list(u) for u in all_units],
        },
        "對比概念矩陣": {
            "filename": "matrices.csv",
            "headers": [
                "matrix_id", "matrix_title", "subject", "unit_id", "cross_topic",
                "difficulty", "cap_refs", "entity", "dimension", "trait",
                "combo_ok", "extra_entities", "tip"
            ],
            "rows": matrix_rows,
        },
        "核心快選題庫": {
            "filename": "core_mc.csv",
            "headers": [
                "q_id", "subject", "unit_id", "cross_topic", "difficulty", "cap_refs",
                "question", "opt1", "opt2", "opt3", "opt4", "answer", "time_sec", "tip"
            ],
            "rows": [
                [
                    q["q_id"], q["subject"], q["unit_id"], q["cross_topic"], q["difficulty"], q["cap_refs"],
                    q["question"], q["options"][0], q["options"][1], q["options"][2], q["options"][3],
                    str(q["answer"]), str(q["time_sec"]), q["tip"]
                ]
                for q in core_mc_objs
            ],
        },
        "是非迷思題庫": {
            "filename": "tf_myths.csv",
            "headers": [
                "tf_id", "subject", "unit_id", "cross_topic", "difficulty", "cap_refs",
                "statement", "is_true", "time_sec", "tip"
            ],
            "rows": [
                [
                    t["tf_id"], t["subject"], t["unit_id"], t["cross_topic"], t["difficulty"], t["cap_refs"],
                    t["statement"], "正確" if t["is_true"] else "錯誤", str(t["time_sec"]), t["tip"]
                ]
                for t in tf_objs
            ],
        },
    }

    batch_ops = []
    for tab_name, spec in tables.items():
        csv_path = os.path.join(sheets_dir, spec["filename"])
        all_rows = [spec["headers"]] + spec["rows"]
        with open(csv_path, "w", encoding="utf-8-sig", newline="") as f:
            writer = csv.writer(f)
            writer.writerows(all_rows)
        batch_ops.append({
            "op": "write",
            "range": f"{tab_name}!A1",
            "data": all_rows,
        })

    with open(os.path.join(sheets_dir, "batch_write.json"), "w", encoding="utf-8") as f:
        json.dump(batch_ops, f, ensure_ascii=False)

    print(f"📦 已輸出 src/data/bank.json 與 sheets_export/（矩陣展開列數：{len(matrix_rows)} 列）")


if __name__ == "__main__":
    main()
