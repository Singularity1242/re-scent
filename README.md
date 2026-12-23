# RESCENE Data

RESCENE 非官方、非营利的数据记录站。全部在 GitHub 上自动运行，不需要开电脑。

## 规则

| 内容 | 怎么记 |
|---|---|
| 长视频、Shorts、直播、TikTok | 发布（直播为开播）满 3 小时读一次播放和点赞，之后不再追踪 |
| 找新作品 | 每天 9 次，算出满 3 小时的时刻，提前等着 |
| 读数时间 | 提前 1 分钟留底，到点读一次，失败才在 2 分钟内重试，选最接近的 |
| 错过 | 留空并写明原因，不估算、不用后来的数字补 |
| 旧的近似数据 | 偏差超过 5 分钟的在作品详情里注明，不混进准时平均 |
| Shorts、TikTok、Instagram | 同一天（韩国时间）合成一组显示平均，月平均每条算一次 |
| 四个平台粉丝数 | 每天韩国时间 23:50 读一次 |
| Google、Naver 指数 | 每天记一次，只记已结束的日子 |

## 文件

- `collector/` 采集：`collect.py` 三小时读数，`daily.py` 每日数字，`sources.py` 各平台怎么读，`core.py` 规则
- `data/` 原始记录，`status.json` 和 `daily-status.json` 可以看每个来源上次成功的时间
- `site/` 网页成品，`web/` 网页源码（在 `web` 里 `npm install && npm run build` 生成到 `site/`）
- `tests/` 规则测试：`python -m unittest discover -s tests`

## 密钥

放在 Settings → Secrets and variables → Actions：`YOUTUBE_API_KEY` 必需，`NAVER_CLIENT_ID` 和 `NAVER_CLIENT_SECRET` 可选。
