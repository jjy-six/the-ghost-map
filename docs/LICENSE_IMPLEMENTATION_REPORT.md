# Phase 4D.2 · 许可证实施报告

基准为 `main` 的初始提交 `cfe10c9`。本阶段新增根目录 `LICENSE` 与 `THIRD_PARTY_NOTICES.md`，更新 `README.md`，并记录本报告。此前的源码许可审计报告保留。

## 授权范围

- [MIT 正文与范围](../LICENSE) 指定 Copyright (c) 2026 Six，授权限项目原创 HTML、CSS、JavaScript 与 Python 数据转换代码。
- [第三方声明](../THIRD_PARTY_NOTICES.md) 记录 SnowData 1.0.0 与其导出 GeoJSON 的 GPL-3、Leaflet 1.9.4 的 BSD 2-Clause，以及 Wellcome 图像 L0063431 的 Public Domain Mark 1.0。声明指向上游、仓库内完整许可或馆藏条目。
- [README](../README.md) 加入 Project Source Code License、Third-party Data and Software Licenses、Data Attribution 三节，标明 MIT 范围及第三方适用条款。数据版权与许可继续以实际来源和现有文件为准。

## 验收

| 检查 | 结果 |
| --- | --- |
| MIT 文本 | 核对版权年份、持有人、授权范围、保留声明条件和免责声明 |
| 第三方原有文件 | 核对官方 SnowData 包内作者、版本与 GPL-3 字段，现有 GPL-3 文本及 Leaflet 版权、条款与免责声明均保留；Wellcome 署名及馆藏链接与现有数据说明一致 |
| README 与第三方声明本地链接 | 引用的许可、源包、数据说明和转换脚本均存在 |
| 原有 25 个发布文件 | README 是唯一有意修改的已跟踪文件。其余 24 个的 Git blob 与初始提交一致 |
| 数据 SHA-256 | 按 Git 初始清单的 LF 字节口径，比对 `data/` 全部已跟踪文件。二进制按原始字节比对，全部一致 |
| 发布 SHA-256 清单 | 保留初始提交的校验清单，README 已注明适用的基准提交 |
| Git 状态 | `git diff --check` 通过。未暂存或提交本阶段变更，HEAD 仍为 `cfe10c9` |

未执行数据转换、修改统计、创建远程仓库、推送或启用 GitHub Pages。
