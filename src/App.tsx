import { useEffect, useMemo, useRef, useState } from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import { photoSizes } from './data/photoSizes';
import type { BackgroundChoice, BackgroundColor, GeneratedImages, LayoutMode, OutputFormat } from './types';
import { canRunBackgroundRemoval, replaceImageBackground } from './utils/backgroundRemoval';
import { downloadBlob, generateLayoutPhoto, generateSinglePhoto, getBackgroundColor } from './utils/canvas';

const backgroundOptions: Array<{ value: BackgroundChoice; label: string }> = [
  { value: 'white', label: '白色' },
  { value: 'blue', label: '蓝色' },
  { value: 'red', label: '红色' },
  { value: 'custom', label: '自定义' },
];

const layoutOptions: Array<{ value: LayoutMode; label: string }> = [
  { value: 'single', label: '单张' },
  { value: '2x2', label: '2×2' },
  { value: '3x3', label: '3×3' },
  { value: 'custom', label: '自定义' },
];

const clampGridValue = (value: number) => Math.min(10, Math.max(1, value || 1));

function getLayoutSize(mode: LayoutMode, rows: number, cols: number) {
  if (mode === '2x2') return { rows: 2, cols: 2 };
  if (mode === '3x3') return { rows: 3, cols: 3 };
  if (mode === 'custom') return { rows: clampGridValue(rows), cols: clampGridValue(cols) };
  return { rows: 1, cols: 1 };
}

function App() {
  const [imageSrc, setImageSrc] = useState('');
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [selectedSizeId, setSelectedSizeId] = useState(photoSizes[0].id);
  const [background, setBackground] = useState<BackgroundChoice>('white');
  const [customBackground, setCustomBackground] = useState('#ffffff');
  const [originalImageSrc, setOriginalImageSrc] = useState('');
  const [hasBackgroundReplaced, setHasBackgroundReplaced] = useState(false);
  const [format, setFormat] = useState<OutputFormat>('png');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('single');
  const [customRows, setCustomRows] = useState(2);
  const [customCols, setCustomCols] = useState(2);
  const [generated, setGenerated] = useState<GeneratedImages | null>(null);
  const [message, setMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isReplacingBackground, setIsReplacingBackground] = useState(false);
  const [backgroundProgress, setBackgroundProgress] = useState('');
  const previousBackgroundColor = useRef('');

  const selectedSize = useMemo(
    () => photoSizes.find((item) => item.id === selectedSizeId) ?? photoSizes[0],
    [selectedSizeId],
  );
  const aspect = selectedSize.pixelWidth / selectedSize.pixelHeight;
  const selectedLayout = getLayoutSize(layoutMode, customRows, customCols);
  const backgroundColor = background === 'custom' ? customBackground : getBackgroundColor(background);
  const currentSizeText = `${selectedSize.name}｜${selectedSize.physicalWidthMm}mm × ${selectedSize.physicalHeightMm}mm｜${selectedSize.pixelWidth}px × ${selectedSize.pixelHeight}px`;

  useEffect(() => {
    setGenerated((current) => {
      if (current) {
        URL.revokeObjectURL(current.singleUrl);
        URL.revokeObjectURL(current.layoutUrl);
      }
      return null;
    });
  }, [imageSrc, selectedSizeId, backgroundColor, format, layoutMode, customRows, customCols]);

  useEffect(() => {
    if (background !== 'custom' && !selectedSize.backgrounds.includes(background) && selectedSize.backgrounds.length === 1) {
      setBackground(selectedSize.backgrounds[0]);
    }
  }, [background, selectedSize]);

  useEffect(() => {
    if (!previousBackgroundColor.current) {
      previousBackgroundColor.current = backgroundColor;
      return;
    }

    if (previousBackgroundColor.current !== backgroundColor && hasBackgroundReplaced && originalImageSrc) {
      setImageSrc(originalImageSrc);
      setHasBackgroundReplaced(false);
    }

    previousBackgroundColor.current = backgroundColor;
  }, [backgroundColor, hasBackgroundReplaced, originalImageSrc]);

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const nextImageSrc = String(reader.result);
      setOriginalImageSrc(nextImageSrc);
      setImageSrc(nextImageSrc);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setHasBackgroundReplaced(false);
      setMessage('');
    };
    reader.readAsDataURL(file);
  };

  const handleCropComplete = (_area: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels);
  };

  const handleReplaceBackground = async () => {
    if (!originalImageSrc) {
      setMessage('请先上传照片');
      return;
    }

    setIsReplacingBackground(true);
    setMessage('');
    setBackgroundProgress('正在准备本地模型');

    try {
      const replacedImageSrc = await replaceImageBackground(originalImageSrc, backgroundColor, setBackgroundProgress);
      setImageSrc(replacedImageSrc);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setHasBackgroundReplaced(true);
      setBackgroundProgress('');
    } catch (error) {
      if (!canRunBackgroundRemoval()) {
        setMessage('背景替换失败：当前页面缺少本地模型运行环境，请刷新或重启本地服务后重试。');
      } else {
        console.error(error);
        setMessage('背景替换失败，请更换更清晰、背景更简单的照片后重试。');
      }
      setBackgroundProgress('');
    } finally {
      setIsReplacingBackground(false);
    }
  };

  const handleGenerate = async () => {
    if (!imageSrc || !croppedAreaPixels) {
      setMessage('请先上传照片');
      return;
    }

    setIsGenerating(true);
    setMessage('');

    try {
      const singleBlob = await generateSinglePhoto(
        imageSrc,
        croppedAreaPixels,
        selectedSize,
        backgroundColor,
        format,
      );
      const layoutBlob = await generateLayoutPhoto(
        singleBlob,
        selectedSize,
        selectedLayout.rows,
        selectedLayout.cols,
        format,
      );

      setGenerated((current) => {
        if (current) {
          URL.revokeObjectURL(current.singleUrl);
          URL.revokeObjectURL(current.layoutUrl);
        }
        return {
          singleBlob,
          layoutBlob,
          singleUrl: URL.createObjectURL(singleBlob),
          layoutUrl: URL.createObjectURL(layoutBlob),
          layoutRows: selectedLayout.rows,
          layoutCols: selectedLayout.cols,
        };
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '生成失败，请重试');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadSingle = () => {
    if (!generated) return;
    downloadBlob(generated.singleBlob, `id-photo-${selectedSize.slug}.${format}`);
  };

  const downloadLayout = () => {
    if (!generated) return;
    const layoutName = generated.layoutRows === 1 && generated.layoutCols === 1 ? 'single' : `${generated.layoutRows}x${generated.layoutCols}`;
    downloadBlob(generated.layoutBlob, `id-photo-layout-${layoutName}.${format}`);
  };

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <h1>证件照可视化裁剪工具</h1>
          <p>上传照片，选择尺寸，拖拽裁剪，一键生成证件照排版。</p>
        </div>
      </header>

      <section className="workspace">
        <aside className="panel controls-panel" aria-label="操作区">
          <label className="upload-box">
            <span>上传照片</span>
            <strong>{imageSrc ? '重新选择照片' : '选择本地照片'}</strong>
            <input type="file" accept="image/*" onChange={handleUpload} />
          </label>

          <label className="field">
            <span>证件照尺寸</span>
            <select value={selectedSizeId} onChange={(event) => setSelectedSizeId(event.target.value)}>
              {photoSizes.map((size) => (
                <option key={size.id} value={size.id}>
                  {size.name} - {size.pixelWidth}×{size.pixelHeight}px
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <span>背景颜色</span>
            <div className="color-options">
              {backgroundOptions.map((item) => (
                <button
                  key={item.value}
                  className={background === item.value ? 'color-option active' : 'color-option'}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => setBackground(item.value)}
                >
                  <span
                    className="color-dot"
                    style={{ backgroundColor: item.value === 'custom' ? customBackground : getBackgroundColor(item.value) }}
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {background === 'custom' && (
            <label className="field">
              <span>自定义颜色</span>
              <input
                className="color-picker"
                type="color"
                value={customBackground}
                onChange={(event) => setCustomBackground(event.target.value)}
              />
            </label>
          )}

          <div className="background-tool">
            <button
              type="button"
              disabled={!imageSrc || isReplacingBackground || isGenerating}
              onClick={handleReplaceBackground}
            >
              {isReplacingBackground ? '处理中...' : '一键抠图换背景'}
            </button>
            <small className="hint">{backgroundProgress || '使用高质量本地模型，首次处理会稍慢。'}</small>
            {hasBackgroundReplaced && <small className="success-text">已生成换背景预览图</small>}
          </div>

          <label className="field">
            <span>图片缩放</span>
            <input min="1" max="4" step="0.01" type="range" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
          </label>

          <div className="field">
            <span>输出格式</span>
            <div className="segmented">
              {(['png', 'jpg'] as OutputFormat[]).map((item) => (
                <button key={item} className={format === item ? 'active' : ''} type="button" onClick={() => setFormat(item)}>
                  {item.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>排版方式</span>
            <div className="layout-grid">
              {layoutOptions.map((item) => (
                <button
                  key={item.value}
                  className={layoutMode === item.value ? 'active' : ''}
                  type="button"
                  onClick={() => setLayoutMode(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {layoutMode === 'custom' && (
            <div className="custom-grid">
              <label className="field">
                <span>自定义行数</span>
                <input min="1" max="10" type="number" value={customRows} onChange={(event) => setCustomRows(clampGridValue(Number(event.target.value)))} />
              </label>
              <label className="field">
                <span>自定义列数</span>
                <input min="1" max="10" type="number" value={customCols} onChange={(event) => setCustomCols(clampGridValue(Number(event.target.value)))} />
              </label>
            </div>
          )}

          {message && <p className="message">{message}</p>}

          <button className="primary-button" type="button" disabled={isGenerating || isReplacingBackground} onClick={handleGenerate}>
            {isGenerating ? '生成中...' : '生成证件照'}
          </button>

          <div className="download-actions">
            <button type="button" disabled={!generated} onClick={downloadSingle}>
              下载单张
            </button>
            <button type="button" disabled={!generated} onClick={downloadLayout}>
              下载排版图
            </button>
          </div>
        </aside>

        <section className="panel crop-panel" aria-label="裁剪预览区">
          <div className="crop-header">
            <h2>裁剪预览</h2>
            <span>{currentSizeText}</span>
          </div>
          <div className="crop-stage" style={{ backgroundColor }}>
            {imageSrc ? (
              <>
                <Cropper
                  image={imageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={aspect}
                  cropShape="rect"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={handleCropComplete}
                />
                <div className="level-guide" aria-hidden="true">
                  <span className="level-line horizontal center" />
                  <span className="level-line horizontal upper" />
                  <span className="level-line horizontal lower" />
                  <span className="level-line vertical center" />
                </div>
              </>
            ) : (
              <div className="empty-state">
                <strong>请上传照片</strong>
                <span>上传后可拖动、缩放并旋转图片</span>
              </div>
            )}
          </div>
        </section>

        <aside className="panel result-panel" aria-label="结果预览区">
          <div className="result-header">
            <h2>结果预览</h2>
            <span>{currentSizeText}</span>
          </div>

          <div className="result-card single-card">
            <h3>单张证件照</h3>
            {generated ? <img src={generated.singleUrl} alt="生成后的单张证件照" /> : <p>生成后显示单张证件照</p>}
          </div>

          <div className="result-card layout-card">
            <h3>排版图</h3>
            {generated ? (
              <>
                <img src={generated.layoutUrl} alt="生成后的排版证件照" />
                <span>
                  {generated.layoutRows} 行 × {generated.layoutCols} 列
                </span>
              </>
            ) : (
              <p>生成后显示整张排版图片</p>
            )}
          </div>
        </aside>
      </section>
    </main>
  );
}

export default App;
