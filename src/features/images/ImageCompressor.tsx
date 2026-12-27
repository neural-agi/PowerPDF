import { executeImageJob } from './jobRunner'
import { useEffect, useState } from 'react'
import { Zap } from 'lucide-react'
import { formatBytes } from '../../lib/files'
import { lossyImageFormats, type LossyImageFormat } from '../../types/image'
import { ImageWorkspace } from './ImageWorkspace'
import { FormatNote, FormatPicker, QualityControl } from './OutputControls'
import { type OpenImage } from './imageProcessing'
import { targetBytes, type TargetUnit } from './targetSize'
import { useImageWorkspace } from './useImageWorkspace'

const targetPresets = [
  { value: 20, unit: 'KB' },
  { value: 50, unit: 'KB' },
  { value: 100, unit: 'KB' },
  { value: 200, unit: 'KB' },
  { value: 500, unit: 'KB' },
  { value: 1, unit: 'MB' },
] as const

function SizeEstimate({
  image,
  format,
  quality,
  paused,
}: {
  image: OpenImage
  format: LossyImageFormat
  quality: number
  paused: boolean
}) {
  const [estimate, setEstimate] = useState<{ key: string; bytes?: number }>()
  const key = `${format}:${quality}`

  useEffect(() => {
    if (paused || estimate?.key === key) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void executeImageJob(
        image.file,
        { kind: 'estimate', options: { format, quality } },
        controller.signal,
      ).then(
        (bytes) => {
          if (!controller.signal.aborted)
            setEstimate({ key, bytes: 'estimate' in bytes ? bytes.estimate : undefined })
        },
        () => {
          if (!controller.signal.aborted) setEstimate({ key })
        },
      )
    }, 240)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [image, format, key, quality, paused, estimate?.key])

  const current = estimate?.key === key ? estimate : undefined
  return (
    <p className="muted size-estimate">
      Estimated output:{' '}
      <strong>
        {current
          ? current.bytes === undefined
            ? 'Unavailable'
            : `~${formatBytes(current.bytes)}`
          : '—'}
      </strong>
    </p>
  )
}

export function ImageCompressor() {
  const state = useImageWorkspace()
  const [mode, setMode] = useState<'quality' | 'target'>('quality')
  const [format, setFormat] = useState<LossyImageFormat>('image/jpeg')
  const [quality, setQuality] = useState(80)
  const [size, setSize] = useState('100')
  const [unit, setUnit] = useState<TargetUnit>('KB')
  const [reduce, setReduce] = useState(false)

  return (
    <ImageWorkspace
      state={state}
      title="Compression"
      action="Compress image"
      suffix="compressed"
      icon={Zap}
      onReset={() => {
        state.resetResult()
        setMode('quality')
        setFormat('image/jpeg')
        setQuality(80)
        setSize('100')
        setUnit('KB')
        setReduce(false)
      }}
      onProcess={(retry = false) =>
        void state.process(
          () =>
            mode === 'target'
              ? { kind: 'target', format, limit: targetBytes(size, unit), reduce }
              : { kind: 'encode', options: { format, quality } },
          'compressed',
          retry,
        )
      }

      settings={
        <>
          <fieldset className="setting-options">
            <legend>Compression mode</legend>
            <div className="option-row">
              <label>
                <input
                  type="radio"
                  name="compression-mode"
                  checked={mode === 'quality'}
                  onChange={() => {
                    setMode('quality')
                    state.resetResult()
                  }}
                />{' '}
                Quality
              </label>
              <label>
                <input
                  type="radio"
                  name="compression-mode"
                  checked={mode === 'target'}
                  onChange={() => {
                    setMode('target')
                    state.resetResult()
                  }}
                />{' '}
                Target file size
              </label>
            </div>
          </fieldset>
          <FormatPicker
            value={format}
            formats={lossyImageFormats}
            onChange={(value) => {
              setFormat(value)
              state.resetResult()
            }}
          />
          {mode === 'quality' ? (
            <>
              <QualityControl
                format={format}
                value={quality}
                onChange={(value) => {
                  setQuality(value)
                  state.resetResult()
                }}
              />
              {state.image && (
                <SizeEstimate
                  image={state.image}
                  format={format}
                  quality={quality}
                  paused={Boolean(state.busy)}
                />
              )}
            </>
          ) : (
            <>
              <div className="paired-fields target-fields">
                <label className="setting-field">
                  <span>Maximum file size</span>
                  <input
                    type="number"
                    min="0.000001"
                    step="any"
                    inputMode="decimal"
                    value={size}
                    onChange={(event) => {
                      setSize(event.target.value)
                      state.resetResult()
                    }}
                  />
                </label>
                <label className="setting-field">
                  <span>Unit</span>
                  <select
                    value={unit}
                    onChange={(event) => {
                      setUnit(event.target.value === 'MB' ? 'MB' : 'KB')
                      state.resetResult()
                    }}
                  >
                    <option value="KB">KB</option>
                    <option value="MB">MB</option>
                  </select>
                </label>
              </div>
              <div className="preset-row" role="group" aria-label="File size presets">
                {targetPresets.map((preset) => (
                  <button
                    type="button"
                    key={preset.value}
                    className="preset"
                    aria-pressed={Number(size) === preset.value && unit === preset.unit}
                    onClick={() => {
                      setSize(String(preset.value))
                      setUnit(preset.unit)
                      state.resetResult()
                    }}
                  >
                    {preset.value} {preset.unit}
                  </button>
                ))}
              </div>
              <label className="check-option">
                <input
                  type="checkbox"
                  checked={reduce}
                  onChange={(event) => {
                    setReduce(event.target.checked)
                    state.resetResult()
                  }}
                />
                Reduce dimensions if needed
              </label>
            </>
          )}
          <FormatNote>
            {format === 'image/jpeg'
              ? 'JPEG fills transparent areas with white. PNG uses lossless encoding and has no quality setting.'
              : 'WebP preserves transparency. PNG uses lossless encoding and has no quality setting.'}
          </FormatNote>
        </>
      }
    />
  )
}
