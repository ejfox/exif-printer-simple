interface Photo {
  id: string
  name: string
  imageUrl: string
  exif: any
  /** Optional EJ-taste score; when present it can be printed beside the frame. */
  ejtaste?: number | null
}

export interface ContactSheetOptions {
  showFilenames: boolean
  showExif: boolean
  margin: number
  spacing: number
  fontSize: number
  /** Print a running number beside each frame. */
  showRank?: boolean
  /** Where numbering starts, so paged sheets stay continuous. */
  rankOffset?: number
  /** 'light' keeps the original paper look; 'dark' matches the proof-sheet style. */
  theme?: 'light' | 'dark'
  /** Optional heading; defaults to the image count. */
  title?: string
}

const DEFAULTS: ContactSheetOptions = {
  showFilenames: true,
  showExif: true,
  margin: 20,
  spacing: 8,
  fontSize: 8
}

const THEMES = {
  light: { bg: '#ffffff', ink: '#1a1a1a', label: '#374151', muted: '#9ca3af', rule: '#e5e7eb', accent: '#e60067' },
  dark: { bg: '#0a0a0a', ink: '#e8e8e8', label: '#e8e8e8', muted: '#737373', rule: '#2a2a2a', accent: '#e60067' }
} as const

/** Points to px at 300 DPI. */
const PT = (p: number) => Math.floor((p * 300) / 72)

export interface PaperGrid {
  cols: number
  rows: number
  perPage: number
  cellW: number
  imgH: number
  cellH: number
  gutter: number
  margin: number
  header: number
  footer: number
}

/**
 * Print-mode grid, same math as _print_contact_sheets in mcp/ejprint.py: as many 3:2
 * cells of at least minThumbIn wide as fit inside the safe area; rows likewise. More
 * photos mean more pages, never smaller thumbnails.
 */
export function calculatePaperGrid(
  pageW: number,
  pageH: number,
  safeIn: number,
  minThumbIn: number,
  dpi = 300
): PaperGrid {
  const margin = Math.floor(safeIn * dpi)
  const gutter = Math.floor(0.12 * dpi)
  const header = PT(16) + PT(8) + Math.floor(0.25 * dpi)
  const footer = PT(6) + Math.floor(0.2 * dpi)
  const capH = PT(8) + PT(6) + Math.floor(0.12 * dpi)
  const minW = Math.floor(minThumbIn * dpi)
  const cols = Math.max(1, Math.floor((pageW - 2 * margin + gutter) / (minW + gutter)))
  const cellW = Math.floor((pageW - 2 * margin - (cols - 1) * gutter) / cols)
  const imgH = Math.floor(cellW / 1.5)
  const cellH = imgH + capH
  const rows = Math.max(
    1,
    Math.floor((pageH - 2 * margin - header - footer + gutter) / (cellH + gutter))
  )
  return { cols, rows, perPage: cols * rows, cellW, imgH, cellH, gutter, margin, header, footer }
}

export function useContactSheet() {
  const calculateGrid = (totalPhotos: number) => {
    // Optimal grid layouts for different photo counts
    if (totalPhotos <= 6) return { cols: 3, rows: 2 }
    if (totalPhotos <= 12) return { cols: 4, rows: 3 }
    if (totalPhotos <= 20) return { cols: 5, rows: 4 }
    if (totalPhotos <= 30) return { cols: 6, rows: 5 }
    if (totalPhotos <= 42) return { cols: 7, rows: 6 }
    return { cols: 8, rows: 7 } // Max 56 photos per sheet
  }

  /** How many photos one sheet holds at the grid chosen for that count. */
  const sheetCapacity = (perSheet?: number) => {
    if (perSheet && perSheet > 0) return perSheet
    const { cols, rows } = calculateGrid(Number.MAX_SAFE_INTEGER)
    return cols * rows
  }

  /**
   * Split a set into sheet-sized pages. The original composable silently dropped
   * anything past the first 56 frames; paginate lets a caller render all of them.
   */
  const paginate = <T>(photos: T[], perSheet?: number): T[][] => {
    const size = sheetCapacity(perSheet)
    const pages: T[][] = []
    for (let i = 0; i < photos.length; i += size) pages.push(photos.slice(i, i + size))
    return pages.length ? pages : [[]]
  }

  const formatExif = (exif: any): string => {
    const settings: string[] = []
    if (exif.FocalLength) settings.push(`${exif.FocalLength}mm`)
    if (exif.FNumber) settings.push(`f/${exif.FNumber}`)
    if (exif.ExposureTime) {
      const speed = parseFloat(exif.ExposureTime)
      settings.push(speed >= 1 ? `${speed}s` : `1/${Math.round(1 / speed)}`)
    }
    if (exif.ISO) settings.push(String(exif.ISO))
    return settings.join(' ')
  }

  const generateContactSheet = async (
    canvas: HTMLCanvasElement,
    photos: Photo[],
    options: Partial<ContactSheetOptions> = DEFAULTS
  ) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const opts: ContactSheetOptions = { ...DEFAULTS, ...options }
    const { margin, spacing, fontSize, showFilenames, showExif, showRank, rankOffset = 0 } = opts
    const palette = THEMES[opts.theme ?? 'light']
    const { cols, rows } = calculateGrid(photos.length)

    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.fillStyle = palette.ink
    ctx.font = `${fontSize + 2}px Helvetica, Arial, sans-serif`
    ctx.textAlign = 'left'
    ctx.fillText(opts.title ?? `CONTACT SHEET — ${photos.length} IMAGES`, margin, margin - 8)

    ctx.font = `${fontSize}px Helvetica, Arial, sans-serif`
    ctx.textAlign = 'right'
    ctx.fillStyle = palette.muted
    const date = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
    ctx.fillText(date.toUpperCase(), canvas.width - margin, margin - 8)

    const availableWidth = canvas.width - margin * 2 - spacing * (cols - 1)
    const availableHeight = canvas.height - margin * 2 - spacing * (rows - 1)
    const cellWidth = availableWidth / cols
    const cellHeight = availableHeight / rows

    const textSpace = showFilenames || showExif ? fontSize * 3 : 0
    const imageHeight = cellHeight - textSpace
    const imageWidth = cellWidth

    const imagePromises = photos.slice(0, cols * rows).map((photo, index) => {
      return new Promise<void>(resolve => {
        const col = index % cols
        const row = Math.floor(index / cols)

        const cellX = margin + col * (cellWidth + spacing)
        const cellY = margin + row * (cellHeight + spacing)

        const img = new Image()
        img.onload = () => {
          const imgAspect = img.width / img.height
          const cellAspect = imageWidth / imageHeight

          let drawWidth: number
          let drawHeight: number
          let drawX: number
          let drawY: number

          if (imgAspect > cellAspect) {
            drawWidth = imageWidth
            drawHeight = imageWidth / imgAspect
            drawX = cellX
            drawY = cellY + (imageHeight - drawHeight) / 2
          } else {
            drawHeight = imageHeight
            drawWidth = imageHeight * imgAspect
            drawX = cellX + (imageWidth - drawWidth) / 2
            drawY = cellY
          }

          ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight)

          ctx.strokeStyle = palette.rule
          ctx.lineWidth = 0.5
          ctx.strokeRect(drawX, drawY, drawWidth, drawHeight)

          if (showFilenames || showExif) {
            ctx.textAlign = 'left'
            let textY = cellY + imageHeight + fontSize + 2
            let textX = cellX

            if (showRank) {
              const rank = String(rankOffset + index + 1).padStart(3, '0')
              ctx.font = `bold ${fontSize}px Helvetica, Arial, sans-serif`
              ctx.fillStyle = palette.accent
              ctx.fillText(rank, textX, textY)
              textX += ctx.measureText(`${rank} `).width
            }

            if (showFilenames) {
              ctx.font = `${fontSize}px Helvetica, Arial, sans-serif`
              ctx.fillStyle = palette.label
              const filename =
                photo.name.length > 20 ? photo.name.substring(0, 17) + '...' : photo.name
              ctx.fillText(filename, textX, textY)
              textY += fontSize + 1
            }

            if (showExif && photo.exif) {
              const settings = formatExif(photo.exif)
              if (settings) {
                ctx.font = `${fontSize - 2}px Helvetica, Arial, sans-serif`
                ctx.fillStyle = palette.muted
                ctx.fillText(settings, cellX, textY)
              }
            }
          }
          resolve()
        }
        img.onerror = () => resolve()
        img.src = photo.imageUrl
      })
    })

    await Promise.all(imagePromises)
  }

  /**
   * Render every photo across as many sheets as it takes, calling back with each
   * finished sheet. Rank numbering stays continuous across pages.
   */
  const generateContactSheets = async (
    canvas: HTMLCanvasElement,
    photos: Photo[],
    options: Partial<ContactSheetOptions> = DEFAULTS,
    onSheet?: (dataUrl: string, page: number, total: number) => void | Promise<void>
  ): Promise<string[]> => {
    const pages = paginate(photos)
    const out: string[] = []
    for (let i = 0; i < pages.length; i++) {
      await generateContactSheet(canvas, pages[i], {
        ...options,
        rankOffset: i * pages[0].length,
        title:
          options.title ??
          `CONTACT SHEET — ${photos.length} IMAGES — SHEET ${i + 1} / ${pages.length}`
      })
      const dataUrl = canvas.toDataURL('image/jpeg', 0.93)
      out.push(dataUrl)
      if (onSheet) await onSheet(dataUrl, i + 1, pages.length)
    }
    return out
  }

  const loadImage = (url: string) =>
    new Promise<HTMLImageElement | null>(resolve => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = url
    })

  /**
   * Render all photos onto real paper pages (portrait, 300 DPI). Everything stays
   * inside safeIn of every edge; type is sized in points. Returns one canvas-sized
   * render per page via onSheet (canvas is reused, so read it inside the callback).
   */
  const generatePaperContactSheets = async (
    canvas: HTMLCanvasElement,
    photos: Photo[],
    paper: { width: number; height: number },
    opts: { safeIn: number; minThumbIn: number; title?: string; showRank?: boolean; showFilenames?: boolean; showExif?: boolean; firstPageOnly?: boolean },
    onSheet?: (dataUrl: string, page: number, total: number) => void | Promise<void>
  ): Promise<string[]> => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return []
    canvas.width = paper.width
    canvas.height = paper.height
    const g = calculatePaperGrid(paper.width, paper.height, opts.safeIn, opts.minThumbIn)
    const { margin: m } = g
    const palette = THEMES.light
    const font = (size: number, bold = false) =>
      `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`
    const pages = paginate(photos, g.perPage)
    const out: string[] = []

    const last = opts.firstPageOnly ? 1 : pages.length
    for (let pi = 0; pi < last; pi++) {
      const page = pages[pi]
      ctx.fillStyle = palette.bg
      ctx.fillRect(0, 0, paper.width, paper.height)
      ctx.textBaseline = 'top'

      ctx.textAlign = 'left'
      ctx.fillStyle = palette.ink
      ctx.font = font(PT(16), true)
      ctx.fillText((opts.title ?? 'CONTACT SHEET').toUpperCase(), m, m)
      const sy = m + PT(16) + Math.floor(0.06 * 300)
      ctx.font = font(PT(8))
      ctx.fillStyle = palette.muted
      ctx.textAlign = 'right'
      ctx.fillText(`SHEET ${String(pi + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`, paper.width - m, sy)
      ctx.strokeStyle = palette.rule
      ctx.lineWidth = 3
      const ry = m + g.header - Math.floor(0.1 * 300)
      ctx.beginPath(); ctx.moveTo(m, ry); ctx.lineTo(paper.width - m, ry); ctx.stroke()

      const gridH = g.rows * g.cellH + (g.rows - 1) * g.gutter
      const top = m + g.header + Math.floor((paper.height - 2 * m - g.header - g.footer - gridH) / 2)
      const imgs = await Promise.all(page.map(p => loadImage(p.imageUrl)))

      page.forEach((photo, i) => {
        const cx = m + (i % g.cols) * (g.cellW + g.gutter)
        const cy = top + Math.floor(i / g.cols) * (g.cellH + g.gutter)
        const img = imgs[i]
        if (img) {
          // cover-fit into the 3:2 cell
          const cell = g.cellW / g.imgH
          const ar = img.width / img.height
          let sw = img.width, sh = img.height, sx = 0, sy2 = 0
          if (ar > cell) { sw = img.height * cell; sx = (img.width - sw) / 2 }
          else { sh = img.width / cell; sy2 = (img.height - sh) / 2 }
          ctx.drawImage(img, sx, sy2, sw, sh, cx, cy, g.cellW, g.imgH)
        }
        const ty = cy + g.imgH + Math.floor(0.05 * 300)
        ctx.textAlign = 'left'
        let off = 0
        if (opts.showRank !== false) {
          const rk = String((pi * g.perPage + i + 1)).padStart(3, '0')
          ctx.font = font(PT(8), true)
          ctx.fillStyle = palette.accent
          ctx.fillText(rk, cx, ty)
          off = ctx.measureText(`${rk}  `).width
        }
        if (opts.showFilenames !== false) {
          ctx.font = font(PT(7))
          ctx.fillStyle = palette.ink
          // Trim from the left to the measured width, so the frame number (the end) survives
          let label = photo.name.replace(/\.[^.]+$/, '')
          const room = g.cellW - off
          if (ctx.measureText(label).width > room) {
            while (label && ctx.measureText(`…${label}`).width > room) label = label.slice(1)
            label = `…${label}`
          }
          ctx.fillText(label, cx + off, ty + PT(1))
        }
        if (opts.showExif !== false && photo.exif) {
          ctx.font = font(PT(6))
          ctx.fillStyle = palette.muted
          // drop whole trailing fields; a clipped "1000" ISO would read as 1
          const parts = formatExif(photo.exif).split(' ')
          while (parts.length && ctx.measureText(parts.join(' ')).width > g.cellW) parts.pop()
          const tech = parts.join(' ')
          ctx.fillText(tech, cx, ty + PT(9))
        }
      })

      const fy = paper.height - m - PT(6)
      ctx.strokeStyle = palette.rule
      ctx.lineWidth = 2
      const ly = fy - Math.floor(0.08 * 300)
      ctx.beginPath(); ctx.moveTo(m, ly); ctx.lineTo(paper.width - m, ly); ctx.stroke()
      ctx.font = font(PT(6))
      ctx.fillStyle = palette.muted
      ctx.textAlign = 'right'
      ctx.fillText(`${photos.length} frames  ·  exif-photo-printer`, paper.width - m, fy)

      const dataUrl = canvas.toDataURL('image/png')
      out.push(dataUrl)
      if (onSheet) await onSheet(dataUrl, pi + 1, pages.length)
    }
    return out
  }

  return {
    calculateGrid,
    generatePaperContactSheets,
    generateContactSheet,
    generateContactSheets,
    paginate,
    sheetCapacity,
    formatExif
  }
}
