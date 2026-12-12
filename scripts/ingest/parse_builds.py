#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
解析各年份 build 脚本 → 结构化题目数据 → JSON（docs/data/out/{year}.json）

依据：docs/data/北京卷{year}/04_生成脚本/ 下的 build 脚本（Builder API）。
- 2019—2025：b.method(...) 形式，figure 直接引用 03_插图 JPG
- 2014—2018：全局 method(...) 形式，figure 引用 裁图 PNG（需映射回 03_插图 JPG）

只读 docs/data 原始数据，输出写入 docs/data/out/（不改动原始数据）。
"""
import ast
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'docs', 'data')
OUT = os.path.join(DATA, 'out')

RE_SINGLE = re.compile(r'^(\d{1,2})．\s*')          # 单选：1．2．...
RE_SUB = re.compile(r'^（(\d{1,2})）\s*')            # 小题：（1）（2）
RE_H2_BIG = re.compile(r'^(\d{1,2})[．.]')           # 大题：16．36．40．...
RE_H2_BIG_SUB = re.compile(r'^(\d{1,2})[（(](\d{1,2})[)）][．.]')  # 大题带小题号：40(2)．41(1)．
RE_H2_GROUP = re.compile(r'^第\s*(\d{1,2})\s*[—\-–]\s*(\d{1,2})\s*题')  # 题组：第 1—3 题
RE_H2_SINGLE = re.compile(r'^第\s*(\d{1,2})\s*题')                          # 单题：第 3 题（无题组）
RE_SCORE = re.compile(r'[（(]\s*(\d+(?:\.\d+)?)\s*分\s*[)）]\s*$')      # 末尾分值：（4 分）
RE_SCORE_ANY = re.compile(r'[（(]\s*(\d+(?:\.\d+)?)\s*分\s*[)）]')        # 任意位置分值（大题标题）

# 2021/2024 非选择题大题总分（来自 build 脚本卷面结构表；小题分布脚本内缺失）
GAP_BIG_TOTALS = {
    2021: {16: 13, 17: 11, 18: 10, 19: 10, 20: 11},
    2024: {16: 13, 17: 12, 18: 11, 19: 12, 20: 7},
}

# 图缺题（官方公开来源即缺失配图，保留题面显式标记 figure_missing=1）
# 依据 02_原卷来源 文件名：「2017 源B 缺第11题图」「2017 源C 因第11题图缺失」
FIG_MISSING = {
    2017: {11},
}


def find_build_script(year):
    d = os.path.join(DATA, f'北京卷{year}', '04_生成脚本')
    for name in (f'build_{year}.py', '.build.py', '.build_bj.py'):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return p
    return None


def jpeg_size(path):
    """纯 Python 读取 JPEG 宽高，返回 (w, h) 或 (None, None)。"""
    try:
        with open(path, 'rb') as f:
            data = f.read()
    except OSError:
        return None, None
    if len(data) < 4 or data[:2] != b'\xff\xd8':
        return None, None
    i = 2
    n = len(data)
    while i + 4 < n:
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
                      0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h = int.from_bytes(data[i + 5:i + 7], 'big')
            w = int.from_bytes(data[i + 7:i + 9], 'big')
            return w, h
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        length = int.from_bytes(data[i + 2:i + 4], 'big')
        if length < 2:
            break
        i += 2 + length
    return None, None


def method_name(call):
    if isinstance(call.func, ast.Attribute):
        return call.func.attr
    if isinstance(call.func, ast.Name):
        return call.func.id
    return None


def str_arg(call, idx):
    if idx >= len(call.args):
        return None
    node = call.args[idx]
    try:
        v = ast.literal_eval(node)
    except Exception:
        return None
    return v if isinstance(v, str) else None


def resolve_figure_path(year, fname):
    """把 build 脚本里的图名解析为 03_插图 的实际文件名与 DB 相对路径。

    2019—2025 直接引用 03_插图 JPG；2014—2018 引用 裁图 PNG，需映射回 JPG。
    """
    imgdir = os.path.join(DATA, f'北京卷{year}', '03_插图')
    # 直接命中
    direct = os.path.join(imgdir, fname)
    if os.path.exists(direct):
        return fname, os.path.join('storage', 'figures', str(year), fname)
    # 裁图 PNG → 03_插图 JPG：按「图N」编号匹配
    base = os.path.splitext(fname)[0]
    m = re.search(r'图(\d+)', base)
    if m:
        key = '图' + m.group(1)
        cands = sorted(os.listdir(imgdir)) if os.path.isdir(imgdir) else []
        for c in cands:
            if c.lower().endswith('.jpg') and key in c:
                return c, os.path.join('storage', 'figures', str(year), c)
    return fname, os.path.join('storage', 'figures', str(year), fname)


def parse_year(year):
    script = find_build_script(year)
    if not script:
        print(f'[parse] 未找到 {year} 的 build 脚本', file=sys.stderr)
        return None

    src = open(script, encoding='utf-8').read()
    try:
        tree = ast.parse(src)
    except SyntaxError as e:
        print(f'[parse] {year} 语法错误: {e}', file=sys.stderr)
        return None

    paper_type = '文综' if year <= 2019 else '等级考'
    single_score = 4 if year <= 2019 else 3

    questions = []
    figures = []
    groups = []
    group_map = {}  # group_id -> group dict

    cur_big = None
    cur_big_score = None
    big_scores = {}  # 大题号 -> 大题总分（来自 h2「N．（X 分）」）
    cur_group_id = None
    cur_group_material = None
    cur_q = None
    pending_figures = []  # (fname, caption) 待归属的图
    pending_quote = None  # quote() 情境材料，归入下一题的题干
    last_qid = None

    def new_group(gid, material):
        g = {'group_id': gid, 'year': year, 'material': material, 'member_ids': []}
        groups.append(g)
        group_map[gid] = g
        return g

    def finish_question():
        nonlocal cur_q
        if cur_q:
            questions.append(cur_q)
            cur_q = None

    def start_question(main, sub_no, stem, score):
        nonlocal cur_q, pending_figures, pending_quote, last_qid
        finish_question()
        if pending_quote:
            stem = (pending_quote + '\n' + (stem or '')).strip()
            pending_quote = None
        if sub_no:
            qid = f'{year}_{main}_{sub_no.strip("()")}'
        else:
            qid = f'{year}_{main}'
        cur_q = {
            'question_id': qid,
            'year': year,
            'paper_type': paper_type,
            'main_question_no': main,
            'sub_question_no': sub_no,
            'question_type': None,
            'score': score,
            'stem': stem,
            'options_json': None,
            'answer': None,
            'analysis': None,
            'pitfall': None,
            'is_open': 0,
            'rubric': None,
            'ability_level': None,
            'scene_theme': None,
            'region_scope': None,
            'region_name': None,
            'figure_type': None,
            'figure_missing': 0,
            'source_ref': os.path.relpath(script, ROOT),
            'difficulty_manual': None,
            'difficulty_system': None,
            'difficulty_calc_at': None,
            '_options': [],
            '_figures': [],
        }
        if cur_group_id and cur_group_id in group_map:
            group_map[cur_group_id]['member_ids'].append(qid)
        for fname, caption in pending_figures:
            cur_q['_figures'].append((fname, caption))
        pending_figures = []
        last_qid = qid
        return cur_q

    calls = []
    for node in tree.body:
        if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
            calls.append(node.value)
        # 注：b = Builder(...) 是 Assign，out = b.save() 是 Assign，均忽略

    for call in calls:
        meth = method_name(call)
        text = str_arg(call, 0)
        if meth is None:
            continue

        if meth == 'h2':
            if not text:
                continue
            m = RE_H2_GROUP.match(text)
            if m:
                x, y = int(m.group(1)), int(m.group(2))
                cur_big = None
                cur_group_id = f'{year}_{x}_{y}'
                cur_group_material = None
                new_group(cur_group_id, None)
                continue
            m = RE_H2_SINGLE.match(text)
            if m:
                # 单题（无题组）
                cur_big = None
                cur_group_id = None
                cur_group_material = None
                continue
            m = RE_H2_BIG_SUB.match(text) or RE_H2_BIG.match(text)
            if m:
                cur_big = int(m.group(1))
                sm = RE_SCORE_ANY.search(text)
                cur_big_score = float(sm.group(1)) if sm else None
                if cur_big_score is not None:
                    big_scores[cur_big] = cur_big_score
                cur_group_id = f'{year}_{cur_big}'
                cur_group_material = None
                new_group(cur_group_id, None)
                continue

        elif meth == 'grouped':
            cur_group_material = text
            if cur_group_id and cur_group_id in group_map:
                group_map[cur_group_id]['material'] = text

        elif meth == 'figure':
            fname, caption = text, str_arg(call, 1)
            pending_figures.append((fname, caption))

        elif meth == 'qhead' or meth == 'para':
            text = text or ''
            # para 仅在「（N）…」形式（2014—2018 旧格式小题）时才是题目；否则忽略（任务副标题等）
            if meth == 'para' and not RE_SUB.match(text):
                continue
            stem = text
            score = None
            sub_no = None
            main = None
            no_number_prefix = False
            m = RE_SUB.match(stem)
            if m:
                sub = int(m.group(1))
                sub_no = f'({sub})'
                main = cur_big
                stem = stem[m.end():]
            else:
                m = RE_SINGLE.match(stem)
                if m:
                    main = int(m.group(1))
                    stem = stem[m.end():]
                else:
                    # 大题下的开放性单问（如第 20 题），无题号前缀
                    main = cur_big
                    no_number_prefix = True
            # 提取末尾分值（如「（4 分）」）
            sm = RE_SCORE.search(stem)
            if sm:
                score = float(sm.group(1))
                stem = stem[:sm.start()].rstrip()
            # 大题开放性单问：分值为大题总分（如「20．（7 分）」）
            if score is None and no_number_prefix and sub_no is None and cur_big_score is not None:
                score = cur_big_score
            start_question(main if main is not None else 0, sub_no, stem, score)

        elif meth == 'options':
            if cur_q is not None:
                cur_q['_options'].append(text or '')

        elif meth == 'answer':
            if cur_q is not None:
                cur_q['answer'] = (cur_q['answer'] + '\n' + text).strip() if cur_q['answer'] else text

        elif meth == 'explain':
            if cur_q is not None:
                cur_q['analysis'] = (cur_q['analysis'] + '\n' + text).strip() if cur_q['analysis'] else text

        elif meth == 'quote':
            pending_quote = text

        # table / h1 / page_break / save 忽略

    finish_question()
    # 仍有未归属的图（理论上不该有）→ 归属最后一道题
    if pending_figures and last_qid:
        for q in questions:
            if q['question_id'] == last_qid:
                for fname, caption in pending_figures:
                    q['_figures'].append((fname, caption))
                break

    # 分值回填：大题下仅一问且缺分 → 用大题总分（如 40(2)/41(1) 各 10 分）
    main_counts = {}
    for q in questions:
        main_counts[q['main_question_no']] = main_counts.get(q['main_question_no'], 0) + 1
    for q in questions:
        if q['score'] is None and q['main_question_no'] in big_scores and main_counts[q['main_question_no']] == 1:
            q['score'] = big_scores[q['main_question_no']]

    # 2021/2024 非选择题小题分值：build 脚本仅有大题总分，小题分布按均分（余数给末问），需复核
    score_note = None
    gap_totals = GAP_BIG_TOTALS.get(year)
    if gap_totals:
        for main_no, total in gap_totals.items():
            subs = sorted(
                [q for q in questions if q['main_question_no'] == main_no and q['score'] is None],
                key=lambda q: int(q['sub_question_no'].strip('()')) if q['sub_question_no'] else 0,
            )
            if not subs:
                continue
            n = len(subs)
            base = int(total // n)
            rem = int(total % n)
            for i, q in enumerate(subs):
                q['score'] = float(base + (1 if i >= n - rem else 0))
        score_note = '本卷非选择题小题分值按大题总分均分（余数给末问），需按官方评分标准复核。'

    # 图缺题显式标记（如 2017 第 11 题）
    fig_missing = FIG_MISSING.get(year, set())
    for q in questions:
        if q['main_question_no'] in fig_missing:
            q['figure_missing'] = 1

    # 后处理题目：类型 / 选项 JSON / 开放题 / 图缺失
    seen_fig_ids = set()
    for q in questions:
        opts = q.pop('_options')
        figs = q.pop('_figures')
        # 选项切分：2019—2025 为单次调用（用「　　」/换行分隔），2014—2018 为逐行调用
        split_opts = []
        for opt in opts:
            for part in re.split(r'[\n]', opt):
                for seg in re.split(r'[　]{2,}', part):
                    seg = seg.strip()
                    if seg:
                        split_opts.append(seg)
        if split_opts:
            q['question_type'] = '单选'
            q['options_json'] = json.dumps(split_opts, ensure_ascii=False)
        else:
            ans = (q.get('answer') or '')
            stem = (q.get('stem') or '')
            if ('开放性' in ans) or ('无固定答案' in ans) or ('采意不采点' in ans) or ('论述' in stem and '论述' in ans):
                q['question_type'] = '论述'
                q['is_open'] = 1
            elif ('绘制' in stem) or ('框图' in stem) or ('作图' in stem):
                q['question_type'] = '作图'
            else:
                q['question_type'] = '简答'
        # 单选分值兜底
        if q['score'] is None and q['question_type'] == '单选':
            q['score'] = single_score
        # 图
        for fname, caption in figs:
            real_fname, path = resolve_figure_path(year, fname)
            # figure_missing：图文件不存在
            missing = 0 if os.path.exists(os.path.join(DATA, f'北京卷{year}', '03_插图', real_fname)) else 1
            q['figure_missing'] = max(q['figure_missing'], missing)
            w, h = jpeg_size(os.path.join(DATA, f'北京卷{year}', '03_插图', real_fname)) if not missing else (None, None)
            base = os.path.splitext(real_fname)[0]
            fig_id = f'{year}_{base}'
            if fig_id in seen_fig_ids:
                k = 2
                while f'{fig_id}_{k}' in seen_fig_ids:
                    k += 1
                fig_id = f'{fig_id}_{k}'
            seen_fig_ids.add(fig_id)
            figures.append({
                'figure_id': fig_id,
                'question_id': q['question_id'],
                'path': path,
                'width': w,
                'height': h,
                'caption': caption,
            })

    # 题组：material 为空则丢弃；member_ids 去重
    groups_out = []
    for g in groups:
        if g['material'] and g['member_ids']:
            g['member_ids'] = list(dict.fromkeys(g['member_ids']))
            g['member_ids_json'] = json.dumps(g['member_ids'], ensure_ascii=False)
            groups_out.append(g)

    return {
        'year': year,
        'paper_type': paper_type,
        'questions': questions,
        'figures': figures,
        'question_groups': groups_out,
        'score_note': score_note,
    }


def main():
    years = [int(a) for a in sys.argv[1:]] or list(range(2014, 2026))
    os.makedirs(OUT, exist_ok=True)
    summary = []
    for y in years:
        data = parse_year(y)
        if data is None:
            continue
        out_path = os.path.join(OUT, f'{y}.json')
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        nq = len(data['questions'])
        nf = len(data['figures'])
        ng = len(data['question_groups'])
        sc = sum(1 for q in data['questions'] if q['question_type'] == '单选')
        summary.append((y, nq, sc, nf, ng))
        print(f'[parse] {y}: 题 {nq}（单选 {sc}）图 {nf} 题组 {ng} → {out_path}')

    print('\n=== 汇总 ===')
    total = 0
    for y, nq, sc, nf, ng in summary:
        total += nq
        print(f'{y}: {nq} 题 / {nf} 图 / {ng} 组')
    print(f'合计: {total} 题')


if __name__ == '__main__':
    main()
