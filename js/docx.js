// 외부 도구 없이 워드(.docx) 파일을 만듭니다. 문서 내용이 어떤 서버로도 나가지 않습니다.
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function zipStore(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
  const head = (sig, n) => { const v = new DataView(new ArrayBuffer(n)); v.setUint32(0, sig, true); return v; };
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const l = head(0x04034b50, 30);
    l.setUint16(4, 20, true); l.setUint16(6, 0x800, true); l.setUint16(12, 0x21, true);
    l.setUint32(14, crc, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true); l.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(l.buffer), nb, data);
    const c = head(0x02014b50, 46);
    c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    dir.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = head(0x06054b50, 22);
  e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
  return out;
}

function makeDocx(blocks) {
  const x = s => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const run = (t, b, hot) => t.split('\n').map((line, i) =>
    `<w:r><w:rPr><w:rFonts w:ascii="Batang" w:hAnsi="Batang" w:eastAsia="바탕"/>${b.bold ? '<w:b/>' : ''}<w:sz w:val="${(b.size || 12) * 2}"/>${hot ? '<w:highlight w:val="yellow"/>' : ''}</w:rPr>${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${x(line)}</w:t></w:r>`).join('');
  const para = b => {
    const rs = b.text.split(/(［[^］]*］)/).filter(Boolean).map(t => run(t, b, t[0] === '［')).join('');
    return `<w:p><w:pPr>${b.bold && !b.cell ? '<w:keepNext/>' : ''}${b.pageBreak ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="${b.gap ? 240 : 0}" w:after="${b.cell ? 0 : 80}" w:line="${b.cell ? 300 : 384}" w:lineRule="auto"/>${b.indent ? '<w:ind w:left="400"/>' : ''}<w:jc w:val="${{ c: 'center', r: 'right' }[b.align] || (b.cell || b.text.includes('\n') ? 'left' : 'both')}"/></w:pPr>${rs}</w:p>`;
  };
  const edge = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(n => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('');
  const table = b => { const w = b.widths.map(p => Math.round(9638 * p / 100));
    return `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>${edge}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>${b.table.map((r, i) => `<w:tr>${r.map((c, j) => `<w:tc><w:tcPr><w:tcW w:w="${w[j]}" w:type="dxa"/></w:tcPr>${para({ text: c || ' ', cell: 1, size: 10, bold: !i, align: !i ? 'c' : '' })}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`; };
  const body = blocks.map(b => b.table ? table(b) : para(b)).join('');
  return zipStore([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    // 법원 제출용 여백: 위 45mm, 왼쪽·오른쪽 20mm, 아래 30mm (민사소송규칙 제4조)
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="2551" w:right="1134" w:bottom="1701" w:left="1134" w:header="851" w:footer="851" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ]);
}
if (typeof module !== 'undefined') module.exports = { makeDocx };
