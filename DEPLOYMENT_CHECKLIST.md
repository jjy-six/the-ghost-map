# THE GHOST MAP · GitHub Pages 发布清单

## 本地准备

- [x] 在独立公开版目录内初始化 Git，分支为 `main`。
- [x] 检查 SnowData 官方源包、数据 GPL-3、Leaflet BSD 2-Clause 和 Wellcome Public Domain Mark。
- [x] 以明确的文件清单暂存发布文件，排除完整研究版、原备份、测试及本机核验文件。运行 `git ls-files` 可检查实际入库范围。
- [x] 记录发布候选文件 SHA-256。校验文件本身列入仓库，其内容不自引用。
- [ ] 使用经作者确认的 Git 显示名和邮箱完成本地初始提交。
- [ ] 若课程要求代码开源，由项目作者指定网页源代码许可并确认使用。现有数据与第三方库各自保留许可。

## 用户确认后的 GitHub 操作

1. 登录 GitHub，创建名为 `the-ghost-map` 的 **Public** 空仓库。保留初始化 README、.gitignore 和许可证选项未勾选，以便直接接收现有本地提交。
2. 在本项目目录配置远程并推送已经核验的 `main`。将 `OWNER` 替换成真实的账号或组织名。

   ```powershell
   git remote add origin https://github.com/OWNER/the-ghost-map.git
   git push -u origin main
   ```

   通过 Git Credential Manager 的 GitHub 登录界面或已授权的其他方式认证。 [向 GitHub 添加本地代码](https://docs.github.com/en/repositories/creating-and-managing-repositories/adding-locally-hosted-code-to-github)

3. 在仓库 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，将分支设置为 **main**，目录设置为 **/(root)**，点击 **Save**。查看 Actions 中的 Pages 部署结果，以设置页显示的实际地址为准。通常格式为 `https://OWNER.github.io/the-ghost-map/`。 [GitHub Pages 发布源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. 确认 HTTPS 可用；如果设置页提供 **Enforce HTTPS**，启用后复查。

## 上线后验收

- [ ] HTTPS 首页、CSS、JS、三个 GeoJSON 及馆藏扫描由 Pages 正常提供。
- [ ] 死亡点 317、Count 573、水泵 13、道路 435 条可绘；筛选、联动和两类详情正确。
- [ ] 桌面、390 px 和 360 px 视口复测，控制台无关键错误。
- [ ] 停止本地 HTTP 服务后，从独立浏览器会话仍可访问同一 HTTPS 地址。

当前只完成本地发布准备。公开仓库创建、推送、启用 Pages 和线上验收须等待用户确认。
