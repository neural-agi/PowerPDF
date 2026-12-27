import { useEffect, useState } from 'react'

export function useObjectUrl(blob: Blob | undefined) {
  const [object, setObject] = useState<{ blob: Blob; url: string }>()

  useEffect(() => {
    const url = blob && URL.createObjectURL(blob)
    // This browser resource must be created and revoked together in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setObject(blob && url ? { blob, url } : undefined)
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [blob])

  return object?.blob === blob ? object?.url : undefined
}
