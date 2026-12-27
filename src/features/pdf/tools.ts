import { Files, Images, Scissors } from 'lucide-react'

export const pdfTools = [
  {
    path: 'merge-pdf',
    label: 'Merge PDF',
    icon: Files,
    description: 'Combine multiple PDFs into one document.',
  },
  {
    path: 'split-pdf',
    label: 'Split PDF',
    icon: Scissors,
    description: 'Extract pages from a PDF into separate documents.',
  },
  {
    path: 'images-to-pdf',
    label: 'Images to PDF',
    icon: Images,
    description: 'Turn images into a PDF document.',
  },
] as const
