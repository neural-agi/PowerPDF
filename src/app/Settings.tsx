import { useRef, useState } from 'react'
import { formatBytes } from '../lib/files'
import type { Theme } from '../types/theme'
import { themes, parseTheme } from '../types/theme'
import { appVersion } from './version'
import { androidBuild, batchLimits, imageLimits, pdfLimits, productName } from './platform'

export function Settings({
  theme,
  chooseTheme,
}: {
  theme: Theme
  chooseTheme: (value: Theme) => void
}) {
  const confirmation = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')

  function clearPreferences() {
    try {
      localStorage.removeItem('pixelpress-theme')
      chooseTheme('system')
      setMessage('Saved preferences cleared. Theme follows your system.')
      confirmation.current?.close()
    } catch {
      setMessage('Browser storage is unavailable. Saved preferences could not be cleared.')
      confirmation.current?.close()
    }
  }

  return (
    <div className="settings-page">
      <section className="panel">
        <div className="panel-heading">
          <h2>Preferences</h2>
          <span className="version-label">Version {appVersion}</span>
        </div>
        <div className="panel-body image-settings">
          <label className="setting-field">
            <span>Theme preference</span>
            <select value={theme} onChange={(event) => chooseTheme(parseTheme(event.target.value))}>
              {themes.map((value) => (
                <option key={value} value={value}>
                  {value[0]?.toUpperCase()}
                  {value.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">Your theme preference is saved on this device.</p>
          <div>
            <button
              type="button"
              className="action secondary"
              onClick={() => confirmation.current?.showModal()}
            >
              Clear saved preferences
            </button>
          </div>
          <p role="status" className="muted">
            {message}
          </p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Help and about</h2>
        </div>
        <div className="panel-body help-content">
          <p>
            {productName} processes images and PDFs on your device. Open a tool, choose files,
            adjust its settings, and{' '}
            {androidBuild ? 'save or share the result.' : 'download the result.'}
          </p>
          <p>
            Use multiple image files for a batch. In the resizer, a locked preset fits images within
            the selected dimensions. Download completed batch results individually or create a ZIP.
          </p>
          <p>
            For PDF extraction, ranges such as 1-3,7 select pages once in document order. Use the up
            and down buttons to reorder documents or images.
          </p>
          {androidBuild ? (
            <p>
              The Android app bundles its tools and can start offline. Choose files stored on your
              device when you are offline.
            </p>
          ) : (
            <p>
              Install ByteTrim through your browser’s app installation option. After the first
              successful online load, the cached tools can work offline.
            </p>
          )}
          <a className="text-link" href="#/privacy">
            Read the privacy policy
          </a>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Formats and limits</h2>
        </div>
        <div className="panel-body help-content">
          <p>
            <strong>Images</strong> · JPEG, PNG and WebP input and output. Up to{' '}
            {imageLimits.fileMiB} MiB per file,
            {imageLimits.side.toLocaleString('en-US')} pixels per side and{' '}
            {imageLimits.pixels / 1_000_000} megapixels. Output support is checked automatically.
          </p>
          <p>
            <strong>Image batches</strong> · Up to {batchLimits.files} files,{' '}
            {formatBytes(batchLimits.inputBytes)} total input and{' '}
            {formatBytes(batchLimits.outputBytes)}
            retained output.{' '}
            {androidBuild
              ? 'One image job runs at a time.'
              : 'At most two image jobs run together.'}
          </p>
          <p>
            <strong>PDFs</strong> · Unencrypted PDFs, up to {pdfLimits.files} files,{' '}
            {formatBytes(pdfLimits.fileBytes)} per file, {formatBytes(pdfLimits.inputBytes)} total
            input, {pdfLimits.pages} total pages and {formatBytes(pdfLimits.outputBytes)} combined
            output. Images to PDF also allows up to {pdfLimits.imagePixels / 1_000_000} megapixels
            combined.
          </p>
          <p>
            PNG encoding is lossless and has no quality setting. Target file sizes use decimal KB
            and MB. Size summaries use binary KiB and MiB.
          </p>
          <p>
            PDF signatures may become invalid. Forms, bookmarks and accessibility tags may be lost.
            Annotations, metadata and active content may remain. {productName} does not sanitize or
            securely redact PDFs. Original files are preserved.
          </p>
        </div>
      </section>
      <dialog
        ref={confirmation}
        aria-labelledby="clear-preferences-title"
        className="confirm-dialog"
      >
        <h2 id="clear-preferences-title">Clear saved preferences?</h2>
        <p>
          This resets the saved theme preference to System. Offline application assets stay
          available.
        </p>
        <div className="file-actions">
          <form method="dialog">
            <button className="action secondary" autoFocus>
              Keep preferences
            </button>
          </form>
          <button type="button" className="action primary" onClick={clearPreferences}>
            Clear preferences
          </button>
        </div>
      </dialog>
    </div>
  )
}
