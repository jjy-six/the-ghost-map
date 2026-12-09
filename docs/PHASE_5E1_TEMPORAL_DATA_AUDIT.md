# Phase 5E.1 · 时间数据来源与重建审计

核验日期为 2026 年 12 月 8 日。推荐从 John Snow 1855 年第二版第 49 页表 I 独立转录逐日数字，以 HistData 和原完整版作为校验材料。本阶段完成了 43 日的内存重建和旧版产物比对。

## 原始来源与现有文件

- **原著**。John Snow 著，John Churchill 于 1855 年在伦敦出版第二版。表 I 给出 Golden Square 与 Broad Street 周边 1854 年 8 月 19 日至 9 月 30 日的两列逐日计数、一条未知发病日期汇总行和一条总计行。第 50–51 页解释来源、日期估计方式及未获知房屋号码而未入地图的记录。 [原著第 49–51 页](https://www.gutenberg.org/files/72894/72894-h/72894-h.htm#Page_49)
- **原完整研究版**。`data/raw/histdata/Snow.dates.csv` 为 HistData 风格导出，含 `rownames,date,attacks,deaths`。同工作区 `THE_GHOST_MAP/Snow.dates.csv` 字节相同，SHA-256 为 `8510a5a9af820d8c6e4565562f87ed3f423a3a7826a2e363976590ff4323bb75`。两个副本均缺少上游包版本凭证。`Snow.deaths.csv` 与 `Snow.pumps.csv` 为另两份空间数据，无事件日期。原完整研究版 `scripts/temporal_analysis.py` 将快照转为 `data/processed/temporal/` 下的逐日 CSV、累计 CSV、`series.json` 和历史事件 CSV，另有 `js/temporal-analysis.js`、`docs/TEMPORAL_DATA_AUDIT.md` 和 `docs/TEMPORAL_ANALYSIS_METHODS.md`。事件标注由项目另行整理。
- **公开版**。检查了 `data/`、`scripts/`、`docs/`、`js/` 和 `index.html`。公开版没有时间数据目录、HistData 逐日 CSV／JSON、时间构建脚本或图表模块。主网页 Evidence & Conclusion 有原著表 I 引文入口。`data/deaths.geojson` 有 317 个地点、Count 合计 573，属性为 `id,Count,Angle,Easting,Northing`，无日期或可与表 I 关联的个案键。
- **HistData 上游**。CRAN 的版本化页面与手册确认 1.1.1，于 2026-10-05 发布。帮助文档称 `Snow.dates` 由表 I 转录，含 44 条记录与三变量。该手册的历史参考条目把年份印成 1885，原著扉页明确为 1855。包中另有关于 `Snow.deaths` 可能重复与缺失个案的专题，范围为数字化空间点，不适用于表 I 的逐日行。 [CRAN 包与版本](https://cran.r-project.org/package=HistData) · [CRAN Snow 数据文档](https://cran.r-project.org/web/packages/HistData/refman/HistData.html#Snow)

## 逐行核验与统计范围

| 序列 | 事件 | 43 日累计 | 唯一逐日峰值 | 原表未知日期 |
| --- | --- | ---: | --- | --- |
| 致死性发病 | 最终死亡者开始发病的日期，部分由 Snow 根据病程和死亡日期回推 | 571 | 1854-09-01，143 例 | 45 例未获可推断发病日期的病程资料 |
| 死亡 | 表 I 中最终死亡者的死亡日期 | 616 | 1854-09-02，127 例 | 未知日期行此列为 0 |

从原著 HTML 表格抽取 43 条有日期行并独立汇总，按日期逐条对比原完整版源 CSV。43/43 行两列数字全同，未知日期行也一致。覆盖日期连续，重复日期为 0。原表明确记载的零分别为发病 8 日、死亡 12 日。原表总计行列出两列各 616，旧 CSV 省略该行并将未知日期记为空值。另对旧版两个逐日 CSV、累计 CSV、JSON 的日期、逐日值和累计值进行了全量比对，结果一致。核验没有重跑会覆盖旧版数据的脚本，也未对官方 R 数据对象做独立二进制导出。

两条线按不同事件日期统计同一历史汇总范围。发病曲线终值 571 加上 45 例未定发病日期即为 616；死亡曲线已计入这 45 人的死亡，表 I 没有给出他们各自的死亡日期身份关联。原表提供每日聚合，无法检验个案层是否重复，亦不能据此推算个人从发病到死亡的间隔。致死性发病数也不代表所有感染或所有发病。

时间序列保留表 I 的范围。SnowData 空间版代表从地图数字化的地点及其 Count；其范围和记录条件与表 I 有别。原著明确提及一些死亡因房屋号码不明纳入表 I 而未绘入原图。现有两个来源没有可核验的逐条关联，616 与 573 的差额也不能归给某组地点、日期或个案。

## 发布与再分发判断

| 候选 | 获取与权利依据 | 可发布范围及保留要求 |
| --- | --- | --- |
| Snow 1855 表 I，John Churchill | 1855 年公开出版的原始记录；英国著作权保护期指导和 Gutenberg 的美国公版作品政策提供依据 | 推荐公开自行重排的逐日历史事实 CSV、JSON 和累计结果。数据及说明注明 Snow、版次、表号、页码及访问出处。可核验的原始历史事实适合独立复用；本方案只输出数据及项目自写说明。 [英国版权期限](https://www.gov.uk/copyright/how-long-copyright-lasts) · [原表](https://www.gutenberg.org/files/72894/72894-h/72894-h.htm#Page_49) |
| Project Gutenberg 电子版本 | 电子整理可公开读取，完整电子文件或附用其商标的分发受政策中 1.C–1.E 等条款约束，境外用户须考虑所在地法律 | 仅用来读表、核对和链接引文。将现代电子版本全文、版面、封面和标识排除出发布数据；如果未来转载电子版，应按其政策审查且按适用条件保留许可。 [Gutenberg 使用条款](https://www.gutenberg.org/policy/license.html) |
| CRAN HistData 1.1.1，Michael Friendly 等维护 | 包元数据的 `GPL` 由 CRAN 展开为 GPL-2 或 GPL-3；`Snow.dates` 文档未另列专属许可 | 固定版本的官方包可按所选 GPL 条款再分发。若直接导出该对象并发布 CSV／JSON，保守按 GPL 管理该数据产物，保留上游版权、来源、许可全文和变更说明，并依所选版本提供或指明合规取得对应源的方式。该判断针对固定官方包内材料；现有旧快照来源版本未证实，建议只校验。 [CRAN](https://cran.r-project.org/package=HistData) · [GNU GPL-3](https://www.gnu.org/licenses/gpl-3.0.html) · [随站 GPL-3 正文](../data/COPYING) |
| 旧本地 CSV／JSON，项目历史产物 | 本地快照来源链在版本上有缺口，JSON 是在旧 CSV 基础上计算的产物 | 保留作比较。新版以原著数字重建，不直接发布旧文件。原著独立转录的许可依据与 HistData 包授权分别记录。 |

## 下一阶段的可复现结构

1. 在 `data/temporal/raw/table-i.csv` 存放独立转录，保留两条特殊行并显式标记 `dated`、`unknown_attack_date`、`printed_total`。在 `data/temporal/README.md` 记录来源 URL、版次页码、转录日期、输入 SHA-256、权利依据及日期口径。原样保留输入，重复构建只写派生目录。
2. `scripts/build_temporal.py` 校验日期及非负整数计数，生成 `data/temporal/processed/daily.csv` 与同目录 `series.json`。逐日输出 ISO 日期、两列逐日数和两列累计数；JSON 元数据单列 45 例、出版总计及来源。仅有日期行参与累计，零值保留。自动找出并列峰值；总计校验包含日期未知项。
3. `tests/verify_temporal.py` 以独立读取原表的结果核对日期、逐行计数、累计增量、唯一性、缺失行及峰值。HistData 可作第二来源核查；若采用官方包材料，按实际选定的许可补充 `COPYING`。将事件标注另行引用和验证。
4. 未来图表 JS 读取单份 JSON，展示两个序列并明确日期含义。图例与摘要标出 45 例未定发病日期及时间、空间来源差异。保持时间线与地图地点筛选相互独立。

本阶段的试算只在内存中运行，交付审计文档及其本地 HTML 阅读页。
