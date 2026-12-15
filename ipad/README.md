# Palm Rush · iPad 横屏试玩版

**[用 Safari 开始游戏](https://xiaoranluo71-code.github.io/Palm-Rush/)** · [下载网页部署包](https://github.com/xiaoranluo71-code/Palm-Rush/releases/download/v1.9.0-ipad/PalmRush-iPad-Web-1.9.0.zip)

横放 iPad，打开链接，等待海滩和车辆出现。第一次载入约 54 MiB，建议使用无线局域网。如果希望从主屏幕直接进入，在 Safari 的分享菜单中选择「添加到主屏幕」。游玩时仍建议保持联网。

![沙滩驾驶时的双指操作](beach.jpg)

## 第一趟试驾

1. 选择「海滩漫游」，右手长按「加速」，左手在方向盘区域左右滑动。离中心越远，转向幅度越大。
2. 点相机图标切到驾驶座，在画面中间拖动就能环顾。再次点击可切到远景，第三次回到追车视角。
3. 点左侧小地图查看全域，选择「直达山脚」体验沿河山路。自由驾驶中还可通过暂停菜单选择「俯瞰河谷」。
4. 想试试计时赛，打开暂停菜单，返回主菜单并选择「限时挑战」。在 150 秒内依次通过 12 个检查点。

| 控件 | 功能 |
| --- | --- |
| 刹车 | 减速，停稳后继续按住可倒车 |
| 漂移 / 氮气 | 转弯时拉手刹 / 加速并消耗氮气 |
| 回正 | 将车移回附近道路 |
| 切换车型 | 在皮卡和跑车之间切换 |
| WAVE 98.6 / 扬声器 | 开关原创电台《Late Tide》 / 开关全部声音 |
| 暂停 | 继续、重新开始、查看驾驶指南或返回主菜单 |

![驾驶座内的限时挑战](cockpit.jpg)

![棕榈湾、棕榈村和翡翠岭](map.jpg)

## 兼容性

此版本在浏览器中运行，无需安装 IPA。需要支持 WebGL 2 和 WebAssembly 的浏览器。建议使用较新的 iPadOS 和独立的横屏 Safari 标签页。遇到内存不足时，可关闭其他大型网页再刷新。游戏目标为 30 帧每秒，实际表现取决于设备。网页包仅包含合成电台、车辆和环境音效。

首版发布前，在 macOS WebKit 中验证了加载，并在 Chromium 的 1024 × 768 触屏模拟环境中测试了多指转向与加速、地图、第一视角、山脚传送、旋转暂停和限时挑战。尚未在实体 iPad 上验证。

## 重新构建

源码位于 [Unity 工程](../outputs/PalmRush-Unity/)。使用 Unity 6000.7.0f1、对应的 WebGL Build Support 和 Python 3。在仓库根目录执行以下命令。非默认安装位置可设置环境变量 `UNITY_EDITOR` 指向 Unity 可执行文件。

```sh
python3 ipad/build.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory release/ipad/site
```

在同一台电脑打开 [本地试玩页](http://127.0.0.1:8080/)。也可以解压版本页的网页包，将服务器目录指向包含 `index.html` 的文件夹。直接从文件管理器打开 HTML 无法正常加载 Unity 资源。

构建脚本在 `release/ipad/Project` 创建独立工程，保留 Unity 缓存并重新生成源文件副本。不要在此目录中直接开发。网页构建会排除录音资源，压缩游戏数据并生成带有内容哈希的资源目录。发布时仅部署 `release/ipad/site` 的内容到 [gh-pages](https://github.com/xiaoranluo71-code/Palm-Rush/tree/gh-pages) 分支根目录，保留 `.nojekyll` 和素材声明。
