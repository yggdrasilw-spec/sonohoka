"use strict";

function buildProtractorScale(prefix, { rotation = 0, readable = false } = {}) {
  const R = 180;
  const baseH = 20;
  let html = '';

  const outerPath = `M ${-R - 10} 0 A ${R + 10} ${R + 10} 0 0 1 ${R + 10} 0 v ${baseH} h ${-(2 * (R + 10))} Z`;
  html += `<path d="${outerPath}" fill="transparent" stroke="#2c3e50" stroke-width="2"/>`;

  html += `<line x1="${-R - 10}" y1="0" x2="${R + 10}" y2="0" stroke="#2c3e50" stroke-width="2"/>`;

  html += `<line x1="-12" y1="0" x2="12" y2="0" stroke="#e74c3c" stroke-width="2"/>`;
  html += `<line x1="0" y1="-12" x2="0" y2="12" stroke="#e74c3c" stroke-width="2"/>`;

  for (let deg = 0; deg <= 180; deg++) {
    const rad = (180 - deg) * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    let tickLen = 6;
    if (deg % 10 === 0) tickLen = 16;
    else if (deg % 5 === 0) tickLen = 11;

    const x1 = R * cos;
    const y1 = -R * sin;
    const x2 = (R - tickLen) * cos;
    const y2 = -(R - tickLen) * sin;

    html += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2c3e50" stroke-width="${deg % 5 === 0 ? 1.5 : 0.8}"/>`;

    if (deg % 10 === 0) {
      const txOuter = (R - 26) * cos;
      const tyOuter = -(R - 26) * sin;
      html += `<text x="${txOuter}" y="${tyOuter}" class="${prefix}-num-outer ${prefix}-deg-${deg}" font-size="${readable ? 15 : 11}" transform="rotate(${-rotation} ${txOuter} ${tyOuter})" font-weight="bold" text-anchor="middle" dominant-baseline="central" fill="#2c3e50" stroke="#ffffff" stroke-width="3" paint-order="stroke fill">${deg}</text>`;

      const txInner = (R - (readable ? 50 : 44)) * cos;
      const tyInner = -(R - (readable ? 50 : 44)) * sin;
      html += `<text x="${txInner}" y="${tyInner}" class="${prefix}-num-inner ${prefix}-deg-${180 - deg}" font-size="${readable ? 14 : 10}" transform="rotate(${-rotation} ${txInner} ${tyInner})" font-weight="bold" text-anchor="middle" dominant-baseline="central" fill="#7f8c8d" stroke="#ffffff" stroke-width="3" paint-order="stroke fill">${180 - deg}</text>`;
    }
  }

  return html;
}
