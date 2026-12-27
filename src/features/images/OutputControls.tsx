import { useState } from 'react'
import { Info } from 'lucide-react'
import { allImageFormats, imageFormats, type ImageFormat } from '../../types/image'
import { supportsImageOutput } from './imageProcessing'

export function FormatPicker<T extends ImageFormat>({
  value,
  formats,
  onChange,
}: {
  value: T
  formats: readonly T[]
  onChange: (format: T) => void
}) {
  const [supported] = useState(() => new Set(allImageFormats.filter(supportsImageOutput)))
  return (
    <label className="setting-field">
      <span>Output format</span>
      <select
        value={value}
        onChange={(event) => {
          const format = formats.find((item) => item === event.target.value)
          if (format) onChange(format)
        }}
      >
        {formats.map((format) => (
          <option key={format} value={format} disabled={!supported.has(format)}>
            {imageFormats[format].label}
            {supported.has(format) ? '' : ' (unavailable)'}
          </option>
        ))}
      </select>
    </label>
  )
}

export function QualityControl({
  format,
  value,
  onChange,
}: {
  format: ImageFormat
  value: number
  onChange: (quality: number) => void
}) {
  if (!imageFormats[format].quality) {
    return <FormatNote>PNG uses lossless encoding and has no quality setting.</FormatNote>
  }
  return (
    <div>
      <div className="quality-heading">
        <label htmlFor="output-quality">{imageFormats[format].label} quality</label>
        <span aria-hidden="true" className="quality-value">
          {value}%
        </span>
      </div>
      <input
        id="output-quality"
        className="quality-slider"
        type="range"
        min="1"
        max="100"
        value={value}
        aria-valuetext={`${value}%`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <div className="quality-scale muted" aria-hidden="true">
        <span>Smaller file</span>
        <span>Higher quality</span>
      </div>
    </div>
  )
}

export function FormatNote({ children }: { children: string }) {
  return (
    <p className="format-note muted">
      <Info size={16} aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
