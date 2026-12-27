import { useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { allImageFormats, type Dimensions, type ImageFormat } from '../../types/image'
import { ImageWorkspace } from './ImageWorkspace'
import { FormatNote, FormatPicker, QualityControl } from './OutputControls'
import { dimensionsLimit, fitDimensions, resizeByAxis } from './dimensions'
import { useImageWorkspace } from './useImageWorkspace'

const presets = [
  { width: 640, height: 480 },
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
  { width: 1080, height: 1080 },
]

export function ImageResizer() {
  const [width, setWidth] = useState<string>()
  const [height, setHeight] = useState<string>()
  const [mode, setMode] = useState<'pixels' | 'percentage'>('pixels')
  const [percent, setPercent] = useState('100')
  const [locked, setLocked] = useState(true)
  const [upscale, setUpscale] = useState(false)
  const [format, setFormat] = useState<ImageFormat>('image/png')
  const [quality, setQuality] = useState(80)

  function resetDimensions() {
    setWidth(undefined)
    setHeight(undefined)
    setPercent('100')
  }

  const state = useImageWorkspace(resetDimensions)
  const { image } = state
  const widthValue = width ?? (image ? String(image.width) : '')
  const heightValue = height ?? (image ? String(image.height) : '')

  function setSize(size: Dimensions) {
    setWidth(String(size.width))
    setHeight(String(size.height))
  }

  function edit(axis: keyof Dimensions, value: string) {
    const pixels = Number(value)
    if (locked && image && Number.isSafeInteger(pixels) && pixels >= 1) {
      setSize(resizeByAxis(image, axis, pixels))
    } else if (axis === 'width') {
      setWidth(value)
    } else {
      setHeight(value)
    }
    state.resetResult()
  }

  return (
    <ImageWorkspace
      state={state}
      title="Resize settings"
      action="Resize image"
      icon={Maximize2}
      suffix="resized"
      onReset={() => {
        state.resetResult()
        resetDimensions()
        setMode('pixels')
        setLocked(true)
        setUpscale(false)
        setFormat('image/png')
        setQuality(80)
      }}
      onProcess={(retry = false) =>
        void state.process(
          () => ({
            kind: 'resize',
            options: { format, quality },
            locked: state.items.length ? locked : false,
            upscale,
            ...(mode === 'percentage'
              ? { percent: Number(percent) }
              : {
                  size:
                    state.items.length && !widthValue && !heightValue
                      ? undefined
                      : { width: Number(widthValue), height: Number(heightValue) },
                }),
          }),
          'resized',
          retry,
        )
      }

      settings={
        <>
          <fieldset className="setting-options">
            <legend>Resize by</legend>
            <div className="option-row">
              <label>
                <input
                  type="radio"
                  name="resize-mode"
                  checked={mode === 'pixels'}
                  onChange={() => {
                    setMode('pixels')
                    state.resetResult()
                  }}
                />{' '}
                Pixels
              </label>
              <label>
                <input
                  type="radio"
                  name="resize-mode"
                  checked={mode === 'percentage'}
                  onChange={() => {
                    setMode('percentage')
                    state.resetResult()
                  }}
                />{' '}
                Percentage
              </label>
            </div>
          </fieldset>
          {mode === 'pixels' ? (
            <>
              <div className="paired-fields">
                <label className="setting-field">
                  <span>Width (px)</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={widthValue}
                    onChange={(event) => edit('width', event.target.value)}
                  />
                </label>
                <label className="setting-field">
                  <span>Height (px)</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={heightValue}
                    onChange={(event) => edit('height', event.target.value)}
                  />
                </label>
              </div>
              <label className="check-option">
                <input
                  type="checkbox"
                  checked={locked}
                  onChange={(event) => {
                    const lock = event.target.checked
                    setLocked(lock)
                    const pixels = Number(widthValue)
                    if (lock && image && Number.isSafeInteger(pixels) && pixels > 0) {
                      setSize(resizeByAxis(image, 'width', pixels))
                    }
                    state.resetResult()
                  }}
                />{' '}
                Lock aspect ratio
              </label>
            </>
          ) : (
            <label className="setting-field">
              <span>Scale (%)</span>
              <input
                type="number"
                min="0.01"
                step="any"
                value={percent}
                onChange={(event) => {
                  setPercent(event.target.value)
                  state.resetResult()
                }}
              />
            </label>
          )}
          <label className="check-option">
            <input
              type="checkbox"
              checked={upscale}
              onChange={(event) => {
                setUpscale(event.target.checked)
                state.resetResult()
              }}
            />{' '}
            Allow upscaling
          </label>
          {(image || state.items.length > 0) && (
            <div
              className="preset-row"
              role="group"
              aria-label={locked ? 'Fit within preset dimensions' : 'Dimension presets'}
            >
              {presets.map((preset) => (
                <button
                  type="button"
                  className="preset"
                  key={preset.width}
                  onClick={() => {
                    setMode('pixels')
                    setSize(locked && image ? fitDimensions(image, preset, upscale) : preset)
                    state.resetResult()
                  }}
                >
                  {preset.width} × {preset.height}
                </button>
              ))}
            </div>
          )}
          <FormatPicker
            formats={allImageFormats}
            value={format}
            onChange={(value) => {
              setFormat(value)
              state.resetResult()
            }}
          />
          <QualityControl
            format={format}
            value={quality}
            onChange={(value) => {
              setQuality(value)
              state.resetResult()
            }}
          />
          <FormatNote>{dimensionsLimit}</FormatNote>
        </>
      }
    />
  )
}
