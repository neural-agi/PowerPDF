import { androidBuild, productName } from './platform'

export function Privacy() {
  return (
    <div className="panel policy">
      <h2>Files and downloads</h2>
      {androidBuild ? (
        <p>
          {productName} processes files on your device. You choose files and save locations through
          Android. Sharing grants the chosen app access to a temporary copy. A system picker or
          share target may offer cloud providers.
        </p>
      ) : (
        <p>
          ByteTrim processes images and PDF documents in your browser. It does not upload your
          files, file names or results. Source files, image thumbnails, results and ZIP archives are
          held in memory while the tool is open. When you download a result, your browser saves it
          to your device.
        </p>
      )}
      <h2>PDF content and metadata</h2>
      <p>
        PDF tools create new files and leave originals intact. New documents use {productName}{' '}
        producer and creator metadata and creation timestamps. Merge and split do not copy the
        source document title, author, subject, keywords or document-level XMP. Copied pages may
        retain metadata inside resources and annotations. Password-protected PDFs are unsupported.{' '}
        {productName}
        does not sanitize PDFs or provide secure redaction. Embedded active content may remain, and
        {productName} does not execute it. Digital signatures, forms, bookmarks, accessibility tags
        and other advanced features may be lost or become unusable. Image-to-PDF exports discard
        source image metadata.
      </p>
      <h2>{androidBuild ? 'Local storage' : 'Browser storage'}</h2>
      {androidBuild ? (
        <p>
          The app saves your theme preference and keeps open files and results in memory. Temporary
          share copies stay in private app cache until they expire and are cleared on a later launch
          or export, or Android clears its cache.
        </p>
      ) : (
        <p>
          ByteTrim stores your theme preference in local storage. The service worker caches
          application assets for offline use. It does not cache the files you open or the output
          files you create.
        </p>
      )}
      <h2>Connections and tracking</h2>
      {androidBuild ? (
        <p>
          The Android app bundles its tools and uses no accounts, advertising, analytics or
          telemetry.
        </p>
      ) : (
        <p>
          ByteTrim has no accounts, advertising, analytics or telemetry. When you open or update the
          hosted app, your browser requests application assets from the hosting provider. The
          provider may process standard connection information, such as your IP address, to deliver
          those assets.
        </p>
      )}
    </div>
  )
}
