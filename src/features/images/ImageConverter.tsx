import { useState } from 'react'
import { Repeat2 } from 'lucide-react'
import { allImageFormats, type ImageFormat } from '../../types/image'
import { ImageWorkspace } from './ImageWorkspace'
import { FormatNote, FormatPicker, QualityControl } from './OutputControls'
import { useImageWorkspace } from './useImageWorkspace'

export function ImageConverter() {
  const state = useImageWorkspace()
  const [format, setFormat] = useState<ImageFormat>('image/png')
  const [quality, setQuality] = useState(80)
  const [background, setBackground] = useState('#ffffff')

  return (
    <ImageWorkspace
      state={state}
      title="Conversion"
      action="Convert image"
      icon={Repeat2}
      suffix="converted"
      onReset={() => {
        state.resetResult()
        setFormat('image/png')
        setQuality(80)
        setBackground('#ffffff')
      }}
      onProcess={(retry = false) =>
        void state.process(
          () => ({ kind: 'encode', options: { format, quality, background } }),
          'converted',
          retry,
        )
      }

      settings={
        <>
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
          {format === 'image/jpeg' ? (
            <label className="setting-field">
              <span>JPEG background</span>
              <span className="color-field">
                <input
                  type="color"
                  value={background}
                  onChange={(event) => {
                    setBackground(event.target.value)
                    state.resetResult()
                  }}
                />
                <span className="muted">{background.toUpperCase()}</span>
              </span>
            </label>
          ) : (
            <FormatNote>Transparent areas are preserved.</FormatNote>
          )}
        </>
      }
    />
  )
}
