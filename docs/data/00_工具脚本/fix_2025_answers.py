# -*- coding: utf-8 -*-
"""按官方参考答案订正 2025 年卷：第 8、11、13 题，以及 17(1)、18(1) 答案要点"""
import os
from docx import Document

BASE = '/Users/solidest/WorkBuddy/spaces/2026_12_12_10-29-40'
PATH = os.path.join(BASE, '北京卷2025', '01_成卷（Word）', '2025年北京高考地理试卷（完整版·含图）.docx')

OFFICIAL = ['C', 'A', 'B', 'D', 'D', 'A', 'B', 'A', 'C', 'B', 'C', 'B', 'C', 'C', 'D']


def set_text(p, text):
    runs = p.runs
    if not runs:
        p.add_run(text)
        return
    runs[0].text = text
    for r in runs[1:]:
        r.text = ''


def main():
    doc = Document(PATH)

    # 1) 速查表
    for t in doc.tables:
        if len(t.columns) >= 16 and t.rows[0].cells[0].text.strip() == '题号':
            row = t.rows[1]
            for i, v in enumerate(OFFICIAL, start=1):
                cell = row.cells[i]
                if cell.paragraphs[0].runs:
                    cell.paragraphs[0].runs[0].text = v

    # 2) 答案汇总
    for p in doc.paragraphs:
        if p.text.startswith('答案汇总：'):
            set_text(p, '答案汇总：' + '　'.join(f'{i}.{a}' for i, a in enumerate(OFFICIAL, 1)))

    ps = doc.paragraphs

    # 3) 第 8 题：答案 D → A，解析改写
    for i, p in enumerate(ps):
        if p.text.strip() == '8．据图推断，当日':
            set_text(ps[i + 2], '【答案】A')
            set_text(ps[i + 3],
                     '【解析】甲地为低压中心（闭合等压线，气流辐合上升），多阴雨天气；'
                     '阴天云量大、大气逆辐射强，故“气流辐合上升，大气逆辐射强”判断成立，A 对。'
                     '乙地南侧为高压、北侧为低压，北半球地转偏向力向右偏转，实际为西南风而非东北风，B 错。'
                     '丙地位于准静止锋冷气团一侧，冷气团过境后气温会回升，不会“持续降低”，C 错。'
                     '丁地位于冷锋锋前，并不在准静止锋控制区，D 错。')
            print('第 8 题已订正')

    # 4) 第 11 题：答案 C 正确，解析方向订正
    for i, p in enumerate(ps):
        if p.text.strip() == '11．驼鹿迁徙':
            set_text(ps[i + 2], '【答案】C')
            set_text(ps[i + 3],
                     '【解析】据图 5 中河流水系的流向可知，该区域河流大致由西北流向东南，说明西北部地势高（斯堪的纳维亚山脉东缘山地），'
                     '东南部地势低（波的尼亚湾沿岸平原）；而驼鹿迁徙路线由东南指向西北，即沿河流上游方向移动，'
                     '故沿途地势大致由低到高，C 对。'
                     '4 月中旬至 5 月初气温回升、对流渐旺，正接近雨季，降水并未“骤减”，A 错；'
                     '该地纬度约 65°N，处于副极地低气压带与极地东风带过渡地带，未进入极地高气压带，B 错；'
                     '瑞典位于斯堪的纳维亚半岛东侧，受半岛山地阻挡，不直接受北大西洋暖流控制，D 错。')
            print('第 11 题解析已订正')

    # 5) 第 13 题：答案 A → C，解析改写
    for i, p in enumerate(ps):
        if p.text.strip() == '13．图示区域规划范围大于长江流域范围，主要考虑到':
            set_text(ps[i + 2], '【答案】C')
            set_text(ps[i + 3],
                     '【解析】规划范围大于流域范围，是为了把流域上游的生态涵养区一并纳入，'
                     '从更大范围实施生态修复，以稳定长江径流量、减少河流含沙量，最终保障长江黄金水道水运航道的畅通与长江经济带的可持续发展，'
                     '故 C 对。该规划以相对统一的自然地理特征为依据，与行政区划无关，规划界线与县界并不完全一致，A 错；'
                     '三江源位于青海省南部，与本区相距甚远，B 错；'
                     '规划范围是依生态功能而非地貌形态划定，D 错。')
            print('第 13 题已订正')

    doc.save(PATH)
    print('saved')


if __name__ == '__main__':
    main()
