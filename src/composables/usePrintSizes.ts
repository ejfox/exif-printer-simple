export interface PrintSize {
  width: number
  height: number
}

export type PrintSizeKey = '4x6' | '5x7' | '8x10' | '8x12' | '11x14' | 'square' | 'contact' | 'video-4k' | 'video-1080p'

/** Real paper for print-mode contact sheets: portrait, 300 DPI. */
export type PaperKey = '8.5x11' | '11x14'

export const PRINT_DPI = 300

export const PAPER_SIZES: Record<PaperKey, PrintSize> = {
  '8.5x11': { width: 2550, height: 3300 },
  '11x14': { width: 3300, height: 4200 }
}

export function usePrintSizes() {
  const sizes: Record<PrintSizeKey, PrintSize> = {
    '4x6': { width: 1800, height: 1200 },
    '5x7': { width: 2100, height: 1500 },
    '8x10': { width: 3000, height: 2400 },
    '8x12': { width: 3600, height: 2400 },
    '11x14': { width: 4200, height: 3300 },
    'square': { width: 1500, height: 1500 },
    'contact': { width: 3000, height: 2400 }, // 8x10 for contact sheets
    'video-4k': { width: 3840, height: 2800 }, // 4K with extra height for captions
    'video-1080p': { width: 1920, height: 1400 } // 1080p with extra height for captions
  }

  const getSizeConfig = (printSize: PrintSizeKey): PrintSize => {
    return sizes[printSize] || sizes['4x6']
  }

  /** Sheet for one photo: portrait photos get a portrait sheet (W/H swapped). */
  const getSheetSize = (printSize: PrintSizeKey, portrait: boolean): PrintSize => {
    const { width, height } = getSizeConfig(printSize)
    return portrait && width > height ? { width: height, height: width } : { width, height }
  }

  const getAspectRatio =(printSize: PrintSizeKey): number => {
    const config = getSizeConfig(printSize)
    return config.width / config.height
  }

  const isSquare = (printSize: PrintSizeKey): boolean => {
    const config = getSizeConfig(printSize)
    return config.width === config.height
  }

  const isVideoFormat = (printSize: PrintSizeKey): boolean => {
    return printSize.startsWith('video-')
  }

  const getAllSizes = (): Record<PrintSizeKey, PrintSize> => {
    return Object.fromEntries(
      Object.entries(sizes).map(([key, value]) => [key, { ...value }])
    ) as Record<PrintSizeKey, PrintSize>
  }

  return {
    getSizeConfig,
    getSheetSize,
    getAspectRatio,
    isSquare,
    isVideoFormat,
    getAllSizes
  }
}

/**
 * EXIF type size in px at 300 DPI. Mirrors ejprint.py (base = max(25, longEdge/68),
 * tech text at 0.82 of it) and never drops below 19px = 4.56pt, the smallest type
 * that still reads on a retail print.
 */
export function exifFontSize(longEdge: number, textSize = 1): number {
  const base = Math.max(25, longEdge / 68)
  return Math.max(19, Math.floor(base * 0.82 * textSize))
}
