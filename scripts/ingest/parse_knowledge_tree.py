#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
解析《地理高考知识体系》Markdown → knowledge_nodes（224 节点）→ docs/data/out/knowledge_nodes.json

结构：
  ## N 模块          → 一级（5）
  ### N.M 主题       → 二级（21）
  #### N.M.K 专题    → 三级（52）
  - N.M.K.L 知识点（说明） → 四级（145）
  根节点 1 个 → 合计 224

只读 docs/data/考标/地理高考知识体系.md，输出写入 docs/data/out/。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'docs', 'data')
SRC = os.path.join(DATA, '考标', '地理高考知识体系.md')
OUT = os.path.join(DATA, 'out')

RE_H1 = re.compile(r'^##\s+(\d)\s+(.+)$')
RE_H2 = re.compile(r'^###\s+(\d\.\d)\s+(.+)$')
RE_H3 = re.compile(r'^####\s+(\d\.\d\.\d)\s+(.+)$')
RE_H4 = re.compile(r'^-\s+(\d\.\d\.\d\.\d)\s+(.+)$')

KB_VERSION = 'V1.0'


def parent_of(code):
    """父节点编号：去掉最后一段。"""
    parts = code.split('.')
    return '.'.join(parts[:-1]) if len(parts) > 1 else 'root'


def parse():
    nodes = []
    root = {
        'node_code': 'root',
        'name': '地理高考知识体系',
        'level': 0,
        'parent_code': None,
        'module_code': 'root',
        'description': '依据《普通高中地理课程标准（2017年版2020年修订）》整理，共 5 模块',
        'sort': 0,
        'is_taggable': 0,
    }
    nodes.append(root)

    sort_counter = {}  # (parent, level) -> seq

    with open(SRC, encoding='utf-8') as f:
        for line in f:
            line = line.rstrip('\n')
            m = RE_H1.match(line)
            if m:
                code, name = m.group(1), m.group(2).strip()
                level = 1
            else:
                m = RE_H2.match(line)
                if m:
                    code, name = m.group(1), m.group(2).strip()
                    level = 2
                else:
                    m = RE_H3.match(line)
                    if m:
                        code, name = m.group(1), m.group(2).strip()
                        level = 3
                    else:
                        m = RE_H4.match(line)
                        if m:
                            code, rest = m.group(1), m.group(2).strip()
                            level = 4
                            # 拆名称与说明（括号内展开要点）
                            pm = re.match(r'^(.*?)[（(](.*)[)）]$', rest)
                            if pm:
                                name = pm.group(1).strip()
                                description = pm.group(2).strip()
                            else:
                                name = rest
                                description = None
                        else:
                            continue
            parent = parent_of(code)
            key = (parent, level)
            sort_counter[key] = sort_counter.get(key, 0) + 1
            nodes.append({
                'node_code': code,
                'name': name,
                'level': level,
                'parent_code': parent,
                'module_code': code.split('.')[0],
                'description': description if level == 4 else None,
                'sort': sort_counter[key],
                'is_taggable': 1 if level in (3, 4) else 0,
            })

    return nodes


def main():
    nodes = parse()
    os.makedirs(OUT, exist_ok=True)
    out_path = os.path.join(OUT, 'knowledge_nodes.json')
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump({'kb_version': KB_VERSION, 'nodes': nodes}, f, ensure_ascii=False, indent=2)

    from collections import Counter
    levels = Counter(n['level'] for n in nodes)
    print(f'[tree] 节点总数 {len(nodes)}：根 {levels[0]} / 模块 {levels[1]} / 主题 {levels[2]} / 专题 {levels[3]} / 知识点 {levels[4]}')
    # 校验 module_code 与 node_code 首段一致
    bad = [n['node_code'] for n in nodes if n['module_code'] != (n['node_code'].split('.')[0] if n['node_code'] != 'root' else 'root')]
    print(f'[tree] module_code 一致性校验：{"通过" if not bad else f"失败 {bad}"}')
    print(f'[tree] 输出 → {out_path}')


if __name__ == '__main__':
    main()
