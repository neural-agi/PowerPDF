import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BatchQueue } from './batchQueue'
import { executeImageJob } from './jobRunner'
import type { ImageOperation } from './imageJob'
import { validateImage } from './imageProcessing'
import { openImage, type ImageResult, type OpenImage } from './imageProcessing'

export function useImageWorkspace(onSourceChange?: () => void) {
  const [queue] = useState(() => new BatchQueue(executeImageJob))
  const items = useSyncExternalStore(queue.subscribe, queue.snapshot)
  const adding = useRef(0)
  const resources = useRef<{ controller?: AbortController; image?: OpenImage }>({})
  const working = useRef(false)
  const [image, setImage] = useState<OpenImage>()
  const [result, setResult] = useState<ImageResult>()
  const [busy, setBusy] = useState<'opening' | 'processing'>()
  const [sourceError, setSourceError] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const current = resources.current
    return () => {
      // This counter invalidates pending asynchronous file validation.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      adding.current++
      queue.clear()
      current.controller?.abort()
      current.image?.bitmap.close()
    }
  }, [queue])

  function resetResult() {
    queue.reset()
    setResult(undefined)
    setError('')
  }

  function remove() {
    adding.current++
    queue.clear()
    const current = resources.current
    current.controller?.abort()
    current.image?.bitmap.close()
    current.image = undefined
    working.current = false
    setImage(undefined)
    setBusy(undefined)
    setSourceError('')
    resetResult()
    onSourceChange?.()
  }

  async function choose(files: FileList) {
    if (!files[0]) return
    if (files.length > 1 || queue.items.length) {
      const incoming = resources.current.image
        ? [resources.current.image.file, ...Array.from(files)]
        : Array.from(files)
      const token = ++adding.current
      queue.cancel()
      working.current = false
      resources.current.controller?.abort()
      resources.current.image?.bitmap.close()
      resources.current.image = undefined
      setImage(undefined)
      setResult(undefined)
      setBusy('opening')
      const messages: string[] = []
      try {
        for (const file of incoming) {
          if (token !== adding.current) break
          let mime = file.type
          let error: string | undefined
          try {
            mime = (await validateImage(file)).format
          } catch (cause) {
            error = cause instanceof Error ? cause.message : 'Invalid image.'
          }
          if (token !== adding.current) break
          const message = queue.add(file, mime, error)
          if (message) messages.push(`${file.name}: ${message}`)
        }
        if (token === adding.current) setSourceError(messages.join(' '))
      } finally {
        if (token === adding.current) setBusy(undefined)
      }
      return
    }

    const file = files[0]
    remove()
    const controller = new AbortController()
    resources.current.controller = controller
    setBusy('opening')
    try {
      const source = await openImage(file, controller.signal)
      if (controller.signal.aborted) {
        source.bitmap.close()
        return
      }
      resources.current.image = source
      setImage(source)
    } catch (cause) {
      if (!controller.signal.aborted) {
        setSourceError(cause instanceof Error ? cause.message : 'The image could not be opened.')
      }
    } finally {
      if (!controller.signal.aborted) setBusy(undefined)
    }
  }

  async function process(operation: () => ImageOperation, suffix: string, retry = false) {
    if (busy || working.current) return
    let settings: ImageOperation
    try {
      settings = operation()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid settings.')
      return
    }
    if (queue.items.length) {
      const token = adding.current
      setBusy('processing')
      try {
        await queue.process(settings, suffix, retry)
      } finally {
        if (token === adding.current) setBusy(undefined)
      }
      return
    }
    if (!image) return
    working.current = true
    const controller = new AbortController()
    resources.current.controller = controller
    setError('')
    setResult(undefined)
    setBusy('processing')
    try {
      const output = await executeImageJob(image.file, settings, controller.signal)
      if (!controller.signal.aborted) setResult(output)
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : 'Processing failed.')
    } finally {
      if (!controller.signal.aborted) {
        working.current = false
        setBusy(undefined)
      }
    }
  }

  function cancel() {
    adding.current++
    resources.current.controller?.abort()
    queue.cancel()
    working.current = false
    setBusy(undefined)
  }

  return {
    image,
    result,
    busy,
    sourceError,
    error,
    choose,
    remove,
    process,
    resetResult,
    queue,
    items,
    cancel,
  }
}

export type ImageWorkspaceState = ReturnType<typeof useImageWorkspace>
