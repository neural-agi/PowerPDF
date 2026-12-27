import { ImageDown, Maximize2, Repeat2 } from 'lucide-react'
import { pdfTools } from '../features/pdf/tools'

export const imageTools = [
  {
    path: 'compress',
    label: 'Image Compressor',
    icon: ImageDown,
    description: 'Reduce file size by quality or by a maximum output size.',
  },
  {
    path: 'resize',
    label: 'Image Resizer',
    icon: Maximize2,
    description: 'Resize by pixels or percentage.',
  },
  {
    path: 'convert',
    label: 'Image Converter',
    icon: Repeat2,
    description: 'Convert images to JPEG, PNG or WebP.',
  },
] as const

export const toolGroups = [
  { label: 'Images', tools: imageTools },
  { label: 'PDF', tools: pdfTools },
] as const

export const tools = [...imageTools, ...pdfTools]
