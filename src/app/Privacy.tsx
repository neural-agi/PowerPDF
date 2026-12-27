export function Privacy() {
  return (
    <div className="panel policy">
      <h2>Files and downloads</h2>
      <p>
        ByteTrim processes images and PDF documents in your browser. It does not upload your files,
        file names or results. Source files, image thumbnails, results and ZIP archives are held in
        memory while the tool is open. When you download a result, your browser saves it to your
        device.
      </p>
      <h2>PDF content and metadata</h2>
      <p>
        PDF tools create new files and leave originals intact. New documents use ByteTrim producer
        and creator metadata and creation timestamps. Merge and split do not copy the source
        document title, author, subject, keywords or document-level XMP. Copied pages may retain
        metadata inside resources and annotations. Password-protected PDFs are unsupported. ByteTrim
        does not sanitize PDFs or provide secure redaction. Embedded active content may remain, and
        ByteTrim does not execute it. Digital signatures, forms, bookmarks, accessibility tags and
        other advanced features may be lost or become unusable. Image-to-PDF exports discard source
        image metadata.
      </p>
      <h2>Browser storage</h2>
      <p>
        ByteTrim stores your theme preference in local storage. The service worker caches
        application assets for offline use. It does not cache the files you open or the output files
        you create.
      </p>
      <h2>Connections and tracking</h2>
      <p>
        ByteTrim has no accounts, advertising, analytics or telemetry. When you open or update the
        hosted app, your browser requests application assets from the hosting provider. The provider
        may process standard connection information, such as your IP address, to deliver those
        assets.
      </p>
    </div>
  )
}
