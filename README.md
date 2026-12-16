# Palm Rush · 霓虹海岸

从棕榈湾的海滨大道出发，向西穿过棕榈村，沿山路开到翡翠泉。自由驾驶、切换第一视角，或挑战 150 秒限时赛。

**[下载 macOS 版 · Apple 芯片](https://github.com/xiaoranluo71-code/Palm-Rush/releases/download/v1.8.1/PalmRush-macOS-1.8.1.zip)** · [首次打开说明](#在-mac-上开始游戏) · [在线试玩](https://xiaoranluo71-code.github.io/Palm-Rush/)

## iPad 横屏试玩 · 1.9.3

**[立即开始游戏](https://xiaoranluo71-code.github.io/Palm-Rush/)** · [触控指南与构建说明](ipad/) · [网页版本下载](https://github.com/xiaoranluo71-code/Palm-Rush/releases/tag/v1.9.3-ipad)

用 iPad 的 Safari 横屏打开，点右上角的四角图标进入或退出全屏。在主菜单或暂停页左上角切换「高清」和「流畅」。驾驶目标为 60 FPS，分辨率随负载自动调整。首次加载约 62 MiB。点击顶部电台的歌名可依次切换《Late Tide》、SZA 的《Snooze》和 Olivia Dean 的《Man I Need》。两首录音在首次选台时加载。

[![在 iPad 触控界面驾驶皮卡，点击进入试玩](ipad/beach.jpg)](https://xiaoranluo71-code.github.io/Palm-Rush/)

## macOS 版 · 1.8.1

**1.8.1** 修复了西北城区山体遮挡道路的问题。查看 [修复前](outputs/PalmRush-Northwest-Before.jpg) 和 [修复后](outputs/PalmRush-Northwest-After.jpg) 的画面。

[下载 macOS 游戏](https://github.com/xiaoranluo71-code/Palm-Rush/releases/download/v1.8.1/PalmRush-macOS-1.8.1.zip) · [下载 1.8.1 Unity 工程](https://github.com/xiaoranluo71-code/Palm-Rush/releases/download/v1.8.1/PalmRush-Unity.zip) · [操作指南和更新记录](outputs/PalmRush-Unity/README.md)

![棕榈村南侧路口](outputs/PalmRush-Pollos.jpg)

### 在 Mac 上开始游戏

适用于 **Apple 芯片的 Mac，macOS 12 或更高版本**。1.8.1 使用本地签名，未经 Apple 公证。若不想为应用单独授权，可以[在浏览器试玩](https://xiaoranluo71-code.github.io/Palm-Rush/)。

1. 从[官方发布页](https://github.com/xiaoranluo71-code/Palm-Rush/releases/tag/v1.8.1)下载 `PalmRush-macOS-1.8.1.zip`。可在终端运行 `shasum -a 256 ~/Downloads/PalmRush-macOS-1.8.1.zip`，与该页的 `SHA256SUMS.txt` 核对。
2. 解压后将 `PalmRush.app` 拖到“应用程序”，双击打开。
3. 若提示无法验证开发者，且已确认来源可信、文件校验一致，按 [Apple 首次打开说明](https://support.apple.com/zh-cn/guide/mac-help/mh40616/mac)，在“系统设置 → 隐私与安全性”中找到 Palm Rush，点“仍要打开”并确认。若校验不符，或系统提示文件已损坏、含恶意软件，请停止安装。

| 操作 | 按键 |
| --- | --- |
| 驾驶 | W、A、S、D |
| 切换视角 / 车辆 | C / T |
| 查看地图 / 回到道路 | M / R |
| 切换电台 / 直接选台 | X / 1、2、3 |
| 驾驶指南 / 暂停 | H / Esc |

## 继续开发

主分支包含最新的 iPad 触控和网页构建代码。要生成可部署的 iPad 网页，请参阅 [构建说明](ipad/README.md#重新构建)。

用 Unity Hub 添加 [outputs/PalmRush-Unity](outputs/PalmRush-Unity/)，选择 Unity `6000.7.0f1`。在编辑器中选择 **Palm Rush → Open Palm Bay**，按 Play 运行。通过 **Palm Rush → Build macOS** 打包。工程已包含烘焙好的场景、碰撞数据、贴图和电台音频。

- [工程说明](outputs/PalmRush-Unity/README.md) 介绍地图坐标、车辆物理、场景结构和资源格式。
- [outputs](outputs/) 保存各阶段的演示视频、截图，以及早期的两个独立 HTML 原型。
- [work](work/) 保存地图生成器、基础地图、贴图和字体制作工具、网页原型源码及开发测试脚本。部分早期工具使用临时工程路径，仅供追溯制作过程。
- [素材来源与授权说明](outputs/PalmRush-Unity/Assets/StreamingAssets/ThirdPartyNotices.txt) 随 Unity 工程一起保存。

## 核对地图

在仓库根目录运行以下命令。只有重新生成地图时才需要安装 Node.js 依赖。重建结果写入 `work/nw-baked/`，保留 Unity 工程中的原文件。

```sh
npm ci --prefix work
node work/ridge-pack.cjs work/nw-ridge
node work/pollos.cjs work/nw-ridge work/nw-baked
cp work/nw-ridge/Highland.bytes work/nw-baked/
node work/check-northwest.cjs work/nw-baked
for file in World.bytes SceneData.json Highland.bytes; do
  cmp "work/nw-baked/$file" "outputs/PalmRush-Unity/Assets/Resources/$file" || exit 1
done
```

只检查现有工程的西北城区道路时，直接运行 `node work/check-northwest.cjs outputs/PalmRush-Unity/Assets/Resources` 即可。
