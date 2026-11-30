from openpyxl import Workbook
from openpyxl.styles import Alignment, Font

rows = [
    ("拆分计划", "我正在负责【项目名称】的【功能模块】。请根据下方需求拆分成可执行、可验收的任务，按任务名称、具体工作、验收标准和前置依赖整理。信息不足时列出待确认事项，不要自行编造。\n需求内容：【在这里粘贴需求】"),
    ("整理日报", "请根据下方日报，按项目和功能模块整理已完成事项、进行中事项和待办事项，并标明原文提到的时间。只使用日报中明确记载的事实，不要推测完成状态；无法确定的信息标注待确认。\n日报内容：【在这里粘贴日报】"),
    ("检查计划", "请检查下方工作计划，找出可能遗漏的前置依赖、时间冲突、描述不清或缺少验收标准的任务，并提出可执行的修改建议。无法判断的内容标注待确认，不要自行补造事实。\n工作计划：【在这里粘贴计划】"),
    ("生成周报", "请根据下方工作记录生成周报，按本周完成、进行中、问题与风险、下周计划四部分整理，并按项目分类。只使用记录中明确提供的事实；没有相关内容时写未提供，不要编造。\n工作记录：【在这里粘贴本周计划、日报和完成情况】"),
    ("请教表格操作", "我想在企微智能表格中实现【目标】，请给出具体操作步骤和需要检查的条件。"),
    ("使用提醒", "在文档中打开问大圆，按需粘贴提示词并补充实际内容。核对事实和结果；是否能直接读取或修改表格，以页面实际能力为准。"),
]
book = Workbook()
sheet = book.active
sheet.title = "AI使用指南"
sheet.append(["使用场景", "提示词与说明"])
for row in rows:
    sheet.append(row)
sheet.column_dimensions["A"].width = 20
sheet.column_dimensions["B"].width = 100
for cell in sheet[1]:
    cell.font = Font(bold=True)
for row in sheet.iter_rows():
    for cell in row:
        cell.alignment = Alignment(wrap_text=True, vertical="top")
book.save("AI使用指南.xlsx")
