import { saveAs } from 'file-saver';

const encoder = new TextEncoder();

const concatenate = (parts) => {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  parts.forEach((part) => {
    result.set(part, offset);
    offset += part.length;
  });
  return result;
};

const makePdf = (jpegBytes, imageWidth, imageHeight) => {
  // A4 landscape in PDF points. The report SVG is rasterized at 2x so labels
  // remain legible when zooming or printing.
  const pageWidth = 842;
  const pageHeight = 595;
  const scale = Math.min(pageWidth / imageWidth, pageHeight / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  const x = (pageWidth - drawWidth) / 2;
  const y = (pageHeight - drawHeight) / 2;
  const content = `q\n${drawWidth.toFixed(2)} 0 0 ${drawHeight.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(content);

  const objects = [
    encoder.encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encoder.encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    encoder.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`),
    concatenate([
      encoder.encode(`<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`),
      jpegBytes,
      encoder.encode('\nendstream'),
    ]),
    concatenate([
      encoder.encode(`<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      encoder.encode('endstream'),
    ]),
  ];

  const parts = [encoder.encode('%PDF-1.4\n%GPSR\n')];
  const offsets = [0];
  let currentOffset = parts[0].length;
  objects.forEach((object, index) => {
    offsets.push(currentOffset);
    const prefix = encoder.encode(`${index + 1} 0 obj\n`);
    const suffix = encoder.encode('\nendobj\n');
    parts.push(prefix, object, suffix);
    currentOffset += prefix.length + object.length + suffix.length;
  });
  const xrefOffset = currentOffset;
  const xref = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
  ].join('');
  parts.push(encoder.encode(xref));
  return concatenate(parts);
};

const exportPdf = async (svgElement, fileName) => {
  if (!svgElement) {
    throw new Error('Chart is not available for PDF export');
  }
  const sourceWidth = Math.max(
    Math.ceil(svgElement.getBoundingClientRect().width),
    Number(svgElement.getAttribute('width')) || 0,
    640,
  );
  const sourceHeight = Math.max(
    Math.ceil(svgElement.getBoundingClientRect().height),
    Number(svgElement.getAttribute('height')) || 0,
    360,
  );
  const scale = 2;
  const svgClone = svgElement.cloneNode(true);
  svgClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svgClone.setAttribute('width', String(sourceWidth));
  svgClone.setAttribute('height', String(sourceHeight));
  const svgBlob = new Blob([new XMLSerializer().serializeToString(svgClone)], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = objectUrl;
    await image.decode();

    const canvas = document.createElement('canvas');
    canvas.width = sourceWidth * scale;
    canvas.height = sourceHeight * scale;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas is not available for PDF export');
    }
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const jpegBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not render chart image'))),
        'image/jpeg',
        0.94,
      );
    });
    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    const pdfBytes = makePdf(jpegBytes, canvas.width, canvas.height);
    saveAs(new Blob([pdfBytes], { type: 'application/pdf' }), fileName);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export default exportPdf;
