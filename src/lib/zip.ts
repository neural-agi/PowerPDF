import JSZip from 'jszip'

export async function createZipFiles(
  files: { name: string; blob: Blob }[],
  progress: (percent: number) => void,
) {
  if (!files.length) throw new Error('There are no completed files to export.')
  const zip = new JSZip()
  for (const file of files) zip.file(file.name, await file.blob.arrayBuffer())
  return zip.generateAsync({ type: 'blob', compression: 'STORE', streamFiles: true }, (metadata) =>
    progress(metadata.percent),
  )
}
