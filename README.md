# 星落圣诞夜 · Starlit Christmas

[在线体验](https://y13796592-glitch.github.io/starlit-christmas/)

拆开礼物盒，粒子汇聚成圣诞树。轻拖转动树，点击挂件查看插画，或在底部打开回忆星河、时间轴和爱心烟花。

- Three.js 渲染粒子树、金属装饰、双螺旋丝带与流星雨。
- 手机端根据设备能力调整渲染预算，浏览器也会遵循系统的减少动态效果设置。
- 支持 MediaPipe 手势识别。摄像头启动后只在浏览器本地处理画面。

## 本地运行

使用 Node.js 22 或更新版本。

```bash
npm ci
npm run dev
npm test
```

`npm run build` 生成可部署的 `dist/`，`npm run preview` 预览构建。首次准备手势资源时，会从 Google 下载指定版本的 MediaPipe 模型并校验其 SHA-256。模型来源见 [public/vision/SOURCE.txt](public/vision/SOURCE.txt)。

## 自定义与托管

编辑 `public/config.json` 可更换名字、文案、插画、时间轴和音频路径。演示插画由随仓库提供的 Pillow 脚本生成。公开部署前，请确认你有权分享配置和 `public/` 中的素材。

GitHub Pages 构建流程位于 `.github/workflows/pages.yml`。在仓库的 **Settings → Pages → GitHub Actions** 启用后，推送到 `main` 会自动部署。

项目代码使用 [MIT](LICENSE)。第三方依赖许可见 [licenses/](licenses/)。
