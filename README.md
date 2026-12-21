# 净屏 · 视频柔焦

在当前标签页的视频中查找你设置的敏感词，给命中的文字区域加一层边缘柔和的模糊。识别在本机完成，无需登录或云端服务。

[下载 v1.0.2](https://github.com/theores/jingping/releases/download/v1.0.2/jingping-1.0.2.zip) · [隐私政策](PRIVACY.md) · [反馈问题](https://github.com/theores/jingping/issues)

## 安装与使用

1. 下载上面的扩展 ZIP 并解压。使用仓库源码时，请选择其中的 `extension` 文件夹。
2. 桌面版 Chrome 116+ 打开 `chrome://extensions/`，Edge 可打开 `edge://extensions/`。开启开发者模式，加载包含 `manifest.json` 的文件夹。
3. 在视频网页打开净屏，点击「开始净屏」。可调整词表、检测间隔、模糊半径、延迟关闭和渐隐时间。关闭弹窗后仍然运行，点击「停止净屏」可移除遮罩。
4. 刷新页面后需重新启动。先在本地试录并回放，确认实际采集画面。

## 适用范围

静止文字采用局部模糊。检测到顶部文字连续横向移动时，遮挡对应横条。仅处理可读取的视频画面，不检查网页上的独立弹窗或其他程序。受保护或跨域的视频可能无法读取。

首次模型加载、采样等待和识别会产生延迟。可能漏检、短暂露字或连带模糊重叠的字幕。不能保证直播画面始终无广告。直播伴侣预览和 Edge 实机兼容性尚未验证。

## 代码与依赖

扩展源码与本地运行模型位于 [extension](extension)，无需构建。ONNX Runtime Web 1.20.1、PaddleOCR PP-OCRv4 和 @gutenye/ocr-models 1.4.2 的许可文件随包提供。
