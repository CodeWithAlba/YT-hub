import { useEffect } from 'react'
import { openVideo } from '../lib/nav'
import type { Video } from '../lib/types'

/** Tocar un vídeo abre su página completa */
export function VideoSheet({ video, onClose }: { video: Video; onClose: () => void }) {
  useEffect(() => { onClose(); openVideo(video.id) }, [])
  return null
}
