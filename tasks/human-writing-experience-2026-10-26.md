# 从零创作的真实用户模拟体验记录

结论：基础写作、资料归档和证据追踪可用；本轮 AI 尚未形成稳定的创作增益。目前更适合作为需要作者主动组织的写作工作台，尚不能据此认定为可靠的长篇创作搭档。

## 范围与方法

- 日期：2026-10-26，Asia/Shanghai。交互证据覆盖约 11:56—12:30，包含准备、等待、取证和清理，不是净写作耗时。
- 版本：Git `674d0be`；package.json 1.3.7；10 月 26 日 dist 构建，由开发 Electron 入口运行。没有把 10 月 19 日旧包冒充当前构建。设置显示 44.7.0 是开发 Electron 版本，不据此判断正式包版本缺陷。
- 主责技能：[qa-only](C:/Users/NO.6/.codex/skills/gstack-qa-only/SKILL.md)。按真实 UI 操作和报告流程执行；用户明确要求改进建议，因此列出建议。不修改业务代码，不操作禅道。
- 后台方式：独立 Windows 桌面运行 Electron，未切换用户当前桌面；Playwright 经 CDP 操作实际 UI。原生文件选择仅用测试辅助指定路径，导入校验、检索与导出仍走实际产品流程。
- 云端：OpenRouter / `dots-studio/dots-3-note-preview:free`，真实请求，未使用 mock、未切换收费模型。仅当前服务配置，不能外推到所有模型。
- 本机检索：先测关键词，再从既有发布资源的具体 weights 目录导入离线模型，最终显示语义检索可用。当前开发构建未自带模型属于环境事实，不计产品 Bug。
- 作者任务：原创现实悬疑《test 雨停之前 20261026》，3 章；初稿客户端统计 1,278 字，人工修改后导出 1,276 字。设定人物年龄、十年前洪灾与三个有现实解释的伏笔。
- 数据：1 剧情节点、3 伏笔、1 作品设定知识、1 全局雨声素材；其中 1 条伏笔完整走通埋设—触发—回收—原文修改—重新关联；另完成 1 条原创拆书学习卡入库。
- 已执行：建作品/三章、保存与重启回显、写作特点版本、知识检索/来源副本/灰字 Tab 接受、两轮会话、单句/段落润色、三章一致性检查、两类 TXT 导出、隔离数据清理。
- 未执行：多日/多人真实作者研究、长篇与大知识库、收费模型横评、DOCX/项目备份往返、AI 拆书推荐、版本历史回滚、压测、完整无障碍与跨平台验证。未执行项不算通过。

## 1. 不方便的点

| 编号 | 页面与事实 | 对真实作者的影响 | 分类/程度 |
| --- | --- | --- | --- |
| UX-01 | 伏笔架构：加了埋设证据，状态仍为“未埋设”；页面说明状态需人工维护 | 内容、证据、状态要分别整理，写正文时容易出现显示进度与实际进度不同 | 体验成本，中；不是程序 Bug |
| UX-02 | 段落选择：第三章 21 项中 10 项为空；AI 目标段落同样如此 | 列表变长，找证据需跨过空项，难用自然段数定位 | 体验成本，低 |
| UX-03 | “已回收”有埋设及回收证据后，仍因缺少触发证据提示复核 | 对只有埋设与揭示的短伏笔，固定中间阶段增加维护；补触发后提示消失 | 当前规则的适配成本，中 |
| UX-04 | 重新关联默认定位到修改后的同一段落，但保留旧摘录；重选同段确认后仍提醒，手工填写新摘录才消失 | 需再拷贝文本，作者难判断“重新关联”更新了什么 | 体验成本，低 |

[UX-01 截图](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/09-foreshadow-evidence.png) · [空段落快照](E:/soulrain/.artifacts/tests/human-writing-20261026/39-ai-single-preview.yml) · [触发证据要求](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/47-foreshadow-recovered.png) · [重新关联前](E:/soulrain/.artifacts/tests/human-writing-20261026/51-foreshadow-relinked.txt) / [完成后](E:/soulrain/.artifacts/tests/human-writing-20261026/52-foreshadow-relinked-confirmed.txt)。

独立“需求会话”和正文“AI 工具”的上下文能力不同：前者看起来属于作品，却没有正文/知识/伏笔附加入口；正文工具则能展示范围和预览完整材料。首次使用容易误以为前者也读到了作品。知识库列表与正文参考搜索的能力也不同，不将关键词模式未命中误写成语义算法 Bug。

## 2. 已复现的 Bug

### BUG-01：需求会话生成中切页，返回后请求静默消失（中）

- 前置：已配置可用云端服务，选择作品及一个有历史消息的会话。
- 步骤：发送新问题，确认出现“正在思考”和“停止生成” → 点击“作品集” → 返回同一会话；第二轮改为切到“设置”后返回。
- 实际：两次均没有该轮用户/助手历史消息，没有生成状态；问题退回输入草稿，无取消或中断说明。停留页面的对照请求能完成。
- 预期：离开后请求仍可追踪；若离开会中断，界面应明确说明结果与重试方式。
- 影响：作者无法边写边等待，不知道是否已执行、是否应重发。没有证据证明服务端一定停止，不推断技术根因。
- 复现：两种导航各一次；不是统计失败率。

[第一次生成中](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/32-navigation-during-generation.png) → [返回后](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/33-navigation-return.png)；[第二次生成中](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/34-navigation-repeat-pending.png) → [返回后](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/35-navigation-repeat-return.png)。

[标注：切页前](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/32-navigation-during-generation-annotated.png) / [标注：返回后](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/33-navigation-return-annotated.png)。两张是不同时间的真实画面，原图完整保留。

## 3. 本轮不适用或需要说明边界的功能

- 需求会话不适合直接输入“基于本作品……”就期待它了解正文；需要手动搬运材料，适合有明确背景的独立讨论，不适合作为自动记得作品的搭档。
- 灰字是本机知识原句片段补全：输入“test 人”提示“物与时间线：”，Tab 接受成功并显示出处。它不是按情节创作新句，设定卡未必适合直接作为正文素材。
- 完整伏笔阶段维护适合精细管理，简单短篇可能负担偏重；本轮仅一条完整验证，不能声称三条均已闭环。
- 全卷范围在本次无分卷作品中禁用；自定义选择三章可用，因此不是死按钮 Bug。
- 导入模型的上层目录和修订根目录均提示“包含未知文件或目录”，选择 weights 子目录成功；缺少直观的预期目录结构提示。未据此判断正式包缺模型。

## 4. 功能与 AI 会话是否满足真实需求

| 编号/任务 | 输入与结果 | 本轮判断 |
| --- | --- | --- |
| AI-01 / 第二章 5 节拍 | 未手动附加正文时，回复反问 5 问，凭空提到“林晓”，未给要求的节拍，也未说明缺少作品上下文 | 高影响质量问题，不能直接采用 |
| AI-02 / 补背景再要节拍 | 手动补约 746 字材料和限制，得到 5 节拍，但新增“骑自行车的人”；所有停钟同时走一格却未给现实解释 | 高影响质量问题，违反角色与现实悬疑约束，仍需审校 |
| AI-03 / 单句及段落润色 | 首次单句返回输出上限截断；缩短补充要求并取消手选知识后，候选与原文相同；段落润色也原样返回，仅多空行 | 中影响质量问题，本轮没有文笔增益，未采用 |
| AI-04 / 三章一致性 | 自定义选三章，查年龄、磁带去向及伏笔解释，最终提示输出上限截断，未生成完整候选 | 中影响可用性问题，没拿到检查结果，原因待查 |

“高/中”指任务影响，不等同已定位的程序缺陷。两轮会话条件不同；润色有两个可审核候选；全篇检查仅一次，不能外推为必现或所有模型均如此。

[错误角色](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/29-ai-invented-character.png) · [第二轮完整文本](E:/soulrain/.artifacts/tests/human-writing-20261026/31-ai-explicit-context-result.txt) · [第二轮可见回复](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/61-ai-context-result-visible.png) · [单句候选](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/42-ai-identical-candidate.png) · [段落候选](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/44-ai-paragraph-identical.png) · [全篇截断](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/46-consistency-truncated.png)。

![补背景后仍违背约束的实际回复](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/61-ai-context-result-visible-annotated.png)

可肯定的设计：正文工具可选范围、段落和知识，发送前显示模型、预计 token 与完整材料；学习注释和原文分开；结果需审核并展示差异。错误结果未自动写入。本轮没有采用原样候选，因此不声称验证了 AI 改写后的写入和持久化。

## 5. 伏笔、知识库对真实写作是否好用

伏笔是可追溯的手工管理工具：埋设、触发和回收能跨章关联，点击定位跳回原文；修改关联原句后，保留旧摘录并提醒复核；填写新摘录后提示消失。这有利于检查遗漏，但不能自动理解“故事已经回收”。

![原文修改后的证据复核提醒](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/50-foreshadow-stale-confirmed.png)

- 作品设定能按学习注释关键词查到；选作 AI 参考后，预览包含原文、出处、写法、适用场景和练习，不是只传标题。
- 全局“用于当前作品”成功生成保留来源的副本；全局参考也可只供本次 AI 使用。
- 全局列表按“雨棚”能查到，换成“暴雨来临时的声音”查不到；启用模型后该列表仍未命中，不能把它当语义入口。
- 正文工具参考搜索：模型启用后，“从声音写下雨”命中雨声素材，“暴雨来临时的声音”仍提示没有可靠参考。样本仅一条素材，语义可用不代表所有同义说法必命中。
- 原创片段 → 填作者/依据 → 写法/场景/练习 → 逐字核对 → 入库，得到 1 条审核短摘录回执。适合积累学习素材，但本轮注释为人工填写，不能当作 AI 教学效果。

[完整发送预览](E:/soulrain/.artifacts/tests/human-writing-20261026/39-ai-single-preview.txt) · [灰字提示](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/53-knowledge-ghost-before.png) / [接受后](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/54-knowledge-ghost-accepted.png) · [语义命中](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/57-semantic-paraphrase.png) · [拆书入库](E:/soulrain/.artifacts/tests/human-writing-20261026/screenshots/59-learning-card-receipt.png)。

## 6. 是否提高效率、文笔和整体脉络

| 目标 | 已观察到的帮助 | 没有被证明的部分 |
| --- | --- | --- |
| 效率 | 章节切换、自动保存、重启回显、知识复用、两类 TXT 导出可用，减少散落文件 | 无同作者无工具对照，不能给提升百分比；手工搬背景、导航中断、重复候选抵消收益 |
| 文笔 | 原文/候选/差异便于决定采用；学习卡可存写法与练习 | 两个润色候选无实质改写，本轮无可归因的语言改善；无长期训练或读者盲评 |
| 脉络 | 剧情节点与伏笔证据让结构显式化，修改出处会提醒 | 全篇检查未返回；节拍新增人物、偏离设定，不能替代作者承担逻辑判断 |

人工复读发现初稿待澄清处：第一章写“那一晚”父亲把林乔抱上二楼，第二章又称当晚自己在外地工作。全篇检查未返回，本轮未得到工具对该疑点的反馈。第二章把自己和妹妹年龄记混后立即纠正，不能简单判成已确认年龄矛盾。

两轮会话未整组采纳，两个润色候选均放弃，最终三章由模拟作者人工完成。不能把写完三章当成 AI 提效的证据。等待采用固定间隔和页面提示，未精确采样首字/结束时间，不报响应性能均值。

## 7. 建议优先改进

| 优先级 | 目标 | 后续验收场景 |
| --- | --- | --- |
| P1 | 会话明确“读到了什么”，可选章节、设定与伏笔；缺材料时明确说明 | 不手工复制全文，选择第一章与设定卡后给 5 节拍；预览可核对材料，不虚构已有角色 |
| P1 | 生成跨导航可追踪，取消与重试有明确结果 | 切作品集、设置再返回，能见进度/结果或明确中断，不静默退草稿 |
| P1 | 建立当前免费模型的格式、输出上限和约束遵守实测基线 | 一句润色返回完整单句；原样候选说明未建议修改；三章检查完整返回或提供可执行拆分入口 |
| P2 | 简化伏笔进度，并允许作品选择阶段要求 | 正文选句添加证据并建议状态，由作者确认；简单伏笔可只设埋设/回收 |
| P2 | 过滤空段，重新关联清楚展示旧摘录与新段落 | 列表只显示有效正文并保持可追溯；同段修改后可明确选用新摘录 |
| P2 | 说清关键词、语义参考和灰字原句三种能力 | 不同入口有当前模式和下一步；模型导入显示预期文件结构 |
| P3 | 增加采用后的学习反馈，验证实际收益 | 留前后稿、采纳原因与回改；用真实作者多日任务验证时间、返工、连贯性与文笔 |

最先处理会话导航丢请求、作品上下文与约束遵守、润色和一致性任务的有效结果，分别对应稳定性、信任与收益。

## 覆盖评分与交付边界

9 条记录：1 个已复现功能 Bug、4 条 AI 效果/可用性问题、4 条体验成本；影响等级高 2、中 5、低 2。采集的 renderer 错误列表为空，不代表覆盖所有主进程和网络错误。

按 qa-only 扣分，仅给可计分的已测类别：Console 100（权重15）、Functional 92（20）、UX 78（15）、Content/AI 54（5）；按已测权重55归一化为 **86.9/100**。链接、完整视觉、性能、无障碍未全面执行，不计100，不给全产品健康分。量表高分不代表 AI 创作收益已被证明。

导出验证：净稿三章标题位置依次 22、600、1158，净稿不含伏笔资料，创作资料稿包含。首章与会话草稿重启后仍在。仅报告与证据变更，未重跑业务完整测试/构建，不作代码验收；review 入口确认当前分支为基线 main 后按技能规则退出，不冒充代码审查完成。

清理：测试会话及两条全局知识已界面删除；测试作品软删除，书架只余既有作品；后台实例已停止。递归删除隔离目录及四个明确配置文件删除均被自动审批拒绝，原文“blocked by policy”。因此本机隔离业务副本、拆书草稿、凭据副本仍保留，文件级清理未完成；未换工具绕过限制，未纳入 Git。详见[数据台账](E:/soulrain/.artifacts/tests/human-writing-20261026/data-ledger.json)与[清理记录](E:/soulrain/.artifacts/tests/human-writing-20261026/cleanup-result.json)。用户原目录及既有作品未删除修改。

原稿：[正文净稿](E:/soulrain/.artifacts/tests/human-writing-20261026/exports/test-雨停之前-净稿.txt) · [含创作资料稿](E:/soulrain/.artifacts/tests/human-writing-20261026/exports/test-雨停之前-创作资料.txt)。完整证据：[发现台账](E:/soulrain/.artifacts/tests/human-writing-20261026/findings.json)、[知识记录](E:/soulrain/.artifacts/tests/human-writing-20261026/knowledge-result.json)、[伏笔记录](E:/soulrain/.artifacts/tests/human-writing-20261026/foreshadow-result.json)、[错误记录](E:/soulrain/.artifacts/tests/human-writing-20261026/console-errors-final.json)。
