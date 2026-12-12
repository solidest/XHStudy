#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
草稿标注：为每题建议「1 主 + 0—2 次」知识体系节点（四级，无单点可标三级）。

方法：关键词匹配（节点名称/说明/祖先名 → 题干+解析），产出草稿供内容管理员审核改判。
- 输出 docs/data/out/question_tags.json（草稿，tagged_by='auto-draft'）
- 输出 docs/data/out/annotation_review.md（人工审核清单）

口径（CLAUDE.md）：primary 唯一、secondary 0—2、主次互斥；默认四级，覆盖整专题可标三级。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'docs', 'data', 'out')
KB_VERSION = 'V1.0'

# 分割词（用于从名称中抽取检索词）
SPLIT = re.compile(r'[：:、，,（()）【】\s、/\\及与和或]')


def load_nodes():
    raw = json.load(open(os.path.join(OUT, 'knowledge_nodes.json'), encoding='utf-8'))
    nodes = {n['node_code']: n for n in raw['nodes']}
    # 四级 + 三级（可作上限）
    leaf = {c: n for c, n in nodes.items() if n['level'] in (3, 4)}
    return nodes, leaf


def build_terms(nodes):
    """为每个可打标节点构建检索词表：自身名称/说明 + 祖先名称。"""
    terms = {}
    for code, n in nodes.items():
        if n['level'] not in (3, 4):
            continue
        t = []
        # 自身
        t += [w for w in SPLIT.split(n['name']) if len(w) >= 2]
        if n.get('description'):
            t += [w for w in SPLIT.split(n['description']) if len(w) >= 2]
        # 祖先（三级专题、二级主题、一级模块名）
        anc = nodes.get(n['parent_code'])
        if anc:
            t += [w for w in SPLIT.split(anc['name']) if len(w) >= 2]
            anc2 = nodes.get(anc['parent_code'])
            if anc2:
                t += [w for w in SPLIT.split(anc2['name']) if len(w) >= 2]
        # 去重，按长度降序（长词优先，更特异）
        terms[code] = sorted(set(t), key=len, reverse=True)
    return terms


def score_question(text, node_terms):
    """返回 (节点号, 命中词列表) 按命中数×词长 加权得分排序。"""
    scored = []
    for code, tlist in node_terms.items():
        hits = [t for t in tlist if t in text]
        if hits:
            weight = sum(len(t) for t in hits)
            scored.append((code, weight, hits))
    scored.sort(key=lambda x: -x[1])
    return scored


def classify(text):
    """判断单/多知识点命中，返回建议主次标签。"""
    nodes, leaf = load_nodes()
    terms = build_terms(nodes)
    scored = score_question(text, terms)
    if not scored:
        return [], []
    top = scored[0]
    primary = top[0]
    # 次节点：命中权重 ≥ 主节点权重的 0.5，且非主节点
    secondary = []
    for code, weight, hits in scored[1:]:
        if weight >= top[1] * 0.5 and len(secondary) < 2:
            secondary.append(code)
    return [primary], secondary


def main():
    nodes, leaf = load_nodes()
    terms = build_terms(nodes)
    tags = []
    review_lines = ['# 草稿标注审核清单（auto-draft）\n',
                    '> 由 annotate_draft.py 关键词匹配生成，供内容管理员改判。每题建议 1 主 + ≤2 次。\n']

    for y in range(2014, 2026):
        paper = json.load(open(os.path.join(OUT, f'{y}.json'), encoding='utf-8'))
        for q in paper['questions']:
            text = ' '.join([q['stem'], q.get('answer') or '', q.get('analysis') or ''])
            scored = score_question(text, terms)
            if not scored:
                review_lines.append(f"- **{q['question_id']}**：未命中任何节点（需人工标注）")
                continue
            top = scored[0]
            primary = top[0]
            secondary = [c for c, w, h in scored[1:4] if w >= top[1] * 0.5][:2]
            for node_code, role in [(primary, 'primary')] + [(c, 'secondary') for c in secondary]:
                tags.append({
                    'question_id': q['question_id'],
                    'node_code': node_code,
                    'role': role,
                    'scope': 'point' if nodes[node_code]['level'] == 4 else 'theme',
                    'kb_version': KB_VERSION,
                    'tagged_by': 'auto-draft',
                    'tagged_at': '2026-12-12',
                })
            # 审核清单
            pn = nodes[primary]['name']
            sn = '；'.join(nodes[c]['name'] for c in secondary)
            review_lines.append(
                f"- {q['question_id']}：主 {primary} {pn}" + (f'；次 {sn}' if sn else ''))

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'question_tags.json'), 'w', encoding='utf-8') as f:
        json.dump({'kb_version': KB_VERSION, 'tags': tags}, f, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT, 'annotation_review.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(review_lines))

    # 统计
    qids = set(t['question_id'] for t in tags if t['role'] == 'primary')
    print(f'[annotate] 草稿标注：{len(tags)} 条（主 {sum(1 for t in tags if t["role"]=="primary")}）')
    print(f'[annotate] 覆盖题数：{len(qids)}')
    print(f'[annotate] 输出 → {os.path.join(OUT, "question_tags.json")} + annotation_review.md')


if __name__ == '__main__':
    main()
