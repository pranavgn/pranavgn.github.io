export function drawGlyphs(ctx, node, width, height, style) {
  ctx.save()
  // Use the same ink bounds and baseline as StretchText, independent of line height.
  ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
  if (style.letterSpacing !== 'normal') ctx.letterSpacing = style.letterSpacing
  const caption = node.hasAttribute('data-caption')
  const text = caption ? node.textContent.toUpperCase() : node.textContent
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
    actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText(text)
  ctx.scale(width / (left + right), height / (caption ? parseFloat(style.fontSize) : ascent + descent))
  ctx.fillStyle = '#fff'
  ctx.fillText(text, left, caption ? (parseFloat(style.fontSize)+ascent-descent)/2 : ascent)
  ctx.restore()
}
