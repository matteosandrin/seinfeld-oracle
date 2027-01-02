// The server handles one request at a time. Load the frames before /ask starts.
const sheets = new Map()

export async function preloadPreviews() {
  try {
    const response = await fetch('/previews')
    if (!response.ok) return
    for (const url of await response.json()) {
      if (sheets.has(url)) continue
      const image = new Image()
      sheets.set(url, image)
      image.onerror = () => sheets.delete(url)
      image.fetchPriority = 'low'
      image.src = url
    }
  } catch {
    // Keep the VCR's blue screen if the library is offline.
  }
}

export function scrubber(texture) {
  const canvas = texture.image
  const ctx = canvas.getContext('2d')
  const width = canvas.width
  const height = canvas.height / 2
  let remaining = [],
    sheet,
    cycle = -1,
    lastFrame = -1

  return (time) => {
    // Read the 8 fps sheets at double speed.
    const index = Math.floor(time * 16)
    const turn = Math.floor(index / 20)
    if (cycle !== turn) {
      if (!remaining.length) {
        remaining = [...sheets.values()].filter((image) => image.complete && image.naturalWidth)
        if (!remaining.length) return false
        if (remaining.length > 1) remaining = remaining.filter((image) => image !== sheet)
      }
      sheet = remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]
      cycle = turn
    }
    if (index !== lastFrame) {
      const frame = index % 20
      const x = (frame % 5) * width
      const y = Math.floor(frame / 5) * height
      // Keep the previous field below the current one for the tracking bands.
      if (lastFrame >= 0) ctx.drawImage(canvas, 0, height)
      ctx.drawImage(sheet, x, y, width, height, 0, 0, width, height)
      if (lastFrame < 0) ctx.drawImage(canvas, 0, height)
      texture.needsUpdate = true
      lastFrame = index
    }
    return true
  }
}

function wrap(ctx, question) {
  const lines = []
  let line = ''
  for (const letter of question.replace(/\s+/g, ' ')) {
    if (ctx.measureText(line + letter).width > 686) {
      if (letter === ' ') {
        lines.push(line)
        line = ''
        continue
      }
      const cut = line.lastIndexOf(' ') + 1 || line.length
      lines.push(line.slice(0, cut).trimEnd())
      line = line.slice(cut)
    }
    line += letter
  }
  lines.push(line.trimEnd())
  return lines
}

export function drawSearch(ctx, question, hint) {
  ctx.save()
  ctx.clearRect(0, 0, 800, 600)
  ctx.textBaseline = 'middle'
  ctx.shadowColor = '#030512'
  ctx.shadowOffsetX = 3
  ctx.shadowOffsetY = 4
  ctx.shadowBlur = 2
  ctx.font = '34px VCR, monospace'
  ctx.fillStyle = '#9fffe1'
  for (const x of [62, 84]) {
    ctx.beginPath()
    ctx.moveTo(x, 64)
    ctx.lineTo(x + 20, 78)
    ctx.lineTo(x, 92)
    ctx.fill()
  }
  ctx.fillText('SEARCH', 117, 78)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff7dc'
  ctx.font = '26px VCR, monospace'
  ctx.fillText(hint, 400, 526)
  const text = question.toUpperCase()
  let lines
  let size = 60
  for (; size > 18; size -= 2) {
    ctx.font = size + 'px VCR, monospace'
    lines = wrap(ctx, text)
    if (lines.length * size <= 360) break
  }
  ctx.textBaseline = 'alphabetic'
  const top = ctx.measureText(lines[0]).actualBoundingBoxAscent
  const bottom = ctx.measureText(lines.at(-1)).actualBoundingBoxDescent
  const center = 300 + (top - bottom) / 2
  ctx.lineJoin = 'round'
  ctx.lineWidth = size * 0.075
  ctx.strokeStyle = '#090a1bd9'
  ctx.fillStyle = '#fffef7'
  lines.forEach((line, i) => {
    const y = center + (i - (lines.length - 1) / 2) * size
    ctx.strokeText(line, 400, y)
    ctx.fillText(line, 400, y)
  })
  ctx.restore()
}
