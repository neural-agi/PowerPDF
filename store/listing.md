# ByteTrim Store submission materials

The reserved product name is ByteTrim. Store ID is 9P9091C5S6FL. Release version is 1.0.0. These materials are prepared for review. No Store submission has been made.

## Product name

ByteTrim

## Short description

Private image and PDF tools that process your files locally and work offline after initial caching.

## Description

ByteTrim brings six practical image and PDF tools into one desktop workspace.

Compress images by quality or a maximum file size, resize by pixels or percentage, and convert between JPEG, PNG and WebP. Process image batches with individual results and local ZIP export.

Merge PDFs in the order you choose, extract page ranges or split documents into separate PDFs. Turn images into PDFs with page sizing, margins, orientation and fit or crop controls.

File processing runs on your device. ByteTrim has no accounts, advertising or analytics. The application caches its tools after the first successful online load so they can work offline.

## Features

- Image compression by quality or target size.
- Image resizing and JPEG, PNG and WebP conversion.
- Batch image processing with cancellation, individual downloads and ZIP export.
- PDF merging, page extraction and interval splitting.
- Images to PDF with page layout controls.
- Light, dark and system themes.

## PDF compatibility

Password-protected PDFs are unsupported. Signatures may become invalid, and interactive forms, bookmarks and accessibility tags may be lost. Embedded annotations, metadata and active content may remain. ByteTrim does not sanitize or securely redact PDFs. Original files are preserved.

## Artwork and screenshots

The original ByteTrim logo is provided in assets/bytetrim-icon-300.png for the Store tile, with 44, 50 and 150 pixel source variants for future Windows artwork preparation. Application and maskable PWA icons are maintained in public/icons.

Six actual 1920 × 1440 desktop screenshots are provided in screenshots/, one for each tool. These captures have no marketing overlays. Captions can use the corresponding tool names.

The artwork follows the dimensions in the [Microsoft PWA Store image guidance](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/pwa/screenshots-and-images) and [Windows icon guidance](https://learn.microsoft.com/en-us/windows/apps/design/style/iconography/app-icon-construction).

## Search keywords

image compressor, image resizer, image converter, PDF merge, PDF split, images to PDF, offline

Enter these within the current Partner Center keyword limits when preparing the submission.

## Production addresses

- Application URL is https://bytetrim.pages.dev/.
- Privacy policy URL is https://bytetrim.pages.dev/#/privacy.
- Deployment and actual validation status are recorded in validation.md.

Bundled dependency notices are public at https://bytetrim.pages.dev/NOTICE.txt and https://bytetrim.pages.dev/THIRD_PARTY_LICENSES.md. JSZip is used under its MIT option.

## Certification notes

No account or sign-in is needed. Open any of the six tools from the sidebar and select synthetic image or PDF files. Each tool creates new downloadable files without overwriting originals. Initial internet access is needed to cache the application. Reload after the service worker controls the page to test offline operation.

All file processing and ZIP generation happen locally. There are no uploads, paid features, advertisements, analytics or background file access. Hosting requests deliver only application assets. The privacy page discloses browser storage and standard hosting connection information.

Encrypted PDFs are rejected. PDF signatures may become invalid; forms, bookmarks and accessibility tags may be lost. Page resources, metadata and active content may remain. The app does not execute embedded content and does not sanitize or securely redact documents.

Image jobs use at most two workers, with a main-thread fallback. PDF parsing, copying and serialization can briefly pause the UI. Discard suppresses a PDF operation's result and stops further steps at a yield point; it does not interrupt an in-flight library call.

## Submission details pending

Publisher identity, package identity and signing values must come from this product's Partner Center entry. Store ID alone is insufficient to create an identified package. Windows 10/11 Edge installation, downloads, offline behavior and package verification remain pending. Manual screen-reader testing and broader PDF-viewer review remain pending. See ../docs/deployment.md for packaging instructions. No support address or company information has been invented.
