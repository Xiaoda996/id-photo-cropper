# id-photo-cropper

## English

id-photo-cropper is a browser-based ID photo cropping and layout tool built with Vite, React, and TypeScript. It helps users upload a local portrait, select a standard ID photo size, visually crop the image, replace the background color, generate a single ID photo, and export printable layouts such as 2×2, 3×3, or custom rows and columns.

All image processing runs locally in the browser. Photos are not uploaded to any server, and the project does not require a backend, login system, or database.

### Features

- Upload and crop local photos directly in the browser
- Standard ID photo sizes with automatic crop aspect ratios
- Drag and zoom support for visual crop adjustment
- One-click background replacement powered by `@imgly/background-removal`
- White, blue, red, and custom background colors
- Crop guides including rule-of-thirds lines and face reference lines
- Canvas-based output with exact pixel dimensions
- Single photo, 2×2, 3×3, and custom layout generation
- PNG and JPG downloads
- Responsive layout for desktop and mobile browsers

### Supported Photo Sizes

| Name | Physical Size | Pixel Size | Background |
| --- | --- | --- | --- |
| One inch | 25mm × 35mm | 295px × 413px | White, blue, red |
| Large one inch | 33mm × 48mm | 390px × 567px | White, blue, red |
| Two inch | 35mm × 49mm | 413px × 579px | White, blue, red |
| Small two inch | 35mm × 45mm | 413px × 531px | White, blue, red |
| China ID card | 26mm × 32mm | 358px × 441px | White |
| China passport | 33mm × 48mm | 390px × 567px | White |
| US visa | 51mm × 51mm | 600px × 600px | White |
| Japan ID photo | 30mm × 40mm | 354px × 472px | White, blue |

## 中文

证件照可视化裁剪与排版工具。项目使用 Vite + React + TypeScript 开发，图片裁剪和背景替换均在浏览器本地完成，不会上传用户照片，不需要后端、登录或数据库。

## 功能特点

- 上传本地照片并进入可视化裁剪
- 选择常见证件照尺寸，裁剪框比例自动变化
- 支持拖动、缩放图片
- 支持一键抠图换背景
- 支持白色、蓝色、红色和自定义背景色
- 裁剪区包含九宫格线、头顶参考线、眼睛参考线、下巴参考线
- 使用 Canvas 生成指定像素尺寸的单张证件照
- 支持单张、2×2、3×3、自定义行列排版
- 支持下载 PNG 或 JPG
- 支持下载单张证件照和整张排版图
- 适配电脑和手机浏览器

> 本项目的图片裁剪和背景替换均在浏览器本地完成，不会上传用户照片。背景替换首次使用时需要加载模型资源，速度取决于网络和设备性能。

## 支持的证件照尺寸

| 名称 | 物理尺寸 | 像素尺寸 | 背景 |
| --- | --- | --- | --- |
| 一寸 | 25mm × 35mm | 295px × 413px | 白色、蓝色、红色 |
| 大一寸 | 33mm × 48mm | 390px × 567px | 白色、蓝色、红色 |
| 二寸 | 35mm × 49mm | 413px × 579px | 白色、蓝色、红色 |
| 小二寸 | 35mm × 45mm | 413px × 531px | 白色、蓝色、红色 |
| 身份证 | 26mm × 32mm | 358px × 441px | 纯白色 |
| 中国护照 | 33mm × 48mm | 390px × 567px | 白色 |
| 美国签证 | 51mm × 51mm | 600px × 600px | 白色 |
| 日本证件照 | 30mm × 40mm | 354px × 472px | 白色、蓝色 |

## 安装方法

```bash
npm install
```

## 本地运行方法

```bash
npm run dev
```

运行后访问终端中显示的本地地址，通常是：

```bash
http://localhost:5173
```

## 打包方法

```bash
npm run build
```

打包产物会生成在 `dist` 目录。

## GitHub Pages 部署方法

项目已在 `vite.config.ts` 中使用 `base: './'`，适合部署到 GitHub Pages 子路径。

1. 执行打包：

```bash
npm run build
```

2. 将 `dist` 目录发布到 GitHub Pages。

也可以使用 `gh-pages` 分支或 GitHub Actions 自动部署。

## 项目截图

> 截图占位：上传项目到 GitHub 后，可以在这里放置工具首页、裁剪区、结果预览区截图。

## 后续计划

- 支持自动换背景
- 支持人脸检测辅助裁剪
- 支持 A4 纸排版
- 支持 5 寸/6 寸相纸排版
- 支持批量生成
- 支持证件照尺寸自定义
