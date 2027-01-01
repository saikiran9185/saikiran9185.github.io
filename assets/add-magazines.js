// Run by "Add my magazines.command". Uses only what macOS already has.
// PDF pages -> media/magazines/<project>/01.jpg, 02.jpg ... and the page count in content/site.json.
// The PDF itself goes along as <project>.pdf: it is what people get from "Download PDF" in the magazine.
ObjC.import('Quartz'); ObjC.import('AppKit');
const fm = $.NSFileManager.defaultManager;
const read = (p) => ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null));
const write = (p, s) => $(s).writeToFileAtomicallyEncodingError(p, true, $.NSUTF8StringEncoding, null);
const list = (p) => (ObjC.deepUnwrap(fm.contentsOfDirectoryAtPathError(p, null)) || []);
const say = (s) => $.NSFileHandle.fileHandleWithStandardOutput.writeData($(s + '\n').dataUsingEncoding($.NSUTF8StringEncoding));
const WIDE = 1400;                                        // pixels across one page

// Draws one page, or one half of a double page, on white.
function draw(page, part, file) {
  const b = page.boundsForBox($.kPDFDisplayBoxCropBox), turned = page.rotation % 180 !== 0;
  const pw = turned ? b.size.height : b.size.width, ph = turned ? b.size.width : b.size.height;
  const w = part ? pw / 2 : pw, h = Math.round(WIDE * ph / w), k = WIDE / w;
  const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, WIDE, h, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
  const g = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep), c = g.CGContext;
  $.CGContextSetRGBFillColor(c, 1, 1, 1, 1); $.CGContextFillRect(c, $.CGRectMake(0, 0, WIDE, h));
  $.CGContextSetInterpolationQuality(c, $.kCGInterpolationHigh);
  $.CGContextScaleCTM(c, k, k);
  if (part === 2) $.CGContextTranslateCTM(c, -w, 0);
  page.drawWithBoxToContext($.kPDFDisplayBoxCropBox, c);
  const jpg = rep.representationUsingTypeProperties($.NSBitmapImageFileTypeJPEG, $({ NSImageCompressionFactor: 0.84 }));
  if (!jpg.writeToFileAtomically(file, true)) throw new Error('could not save ' + file);
  return h / WIDE;
}

function run(argv) {
  const root = argv[0], inbox = root + '/My magazines', json = root + '/content/site.json';
  const text = read(json), data = JSON.parse(text);
  const pdfs = list(inbox).filter((f) => /\.pdf$/i.test(f)).sort();
  if (!pdfs.length) { say('No PDF found. Put your magazine in the folder "My magazines" and name it after the project, for example ruby.pdf'); return; }
  const ids = data.projects.map((p) => p.id);
  let changed = false;
  for (const f of pdfs) {
    const id = f.replace(/\.pdf$/i, '').trim().toLowerCase().replace(/[\s_]+/g, '-');
    if (!ids.includes(id)) { say(`SKIPPED ${f}: no project has this name. Use one of: ${data.issues.map((x) => x.id).join(', ')}`); continue; }
    const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(inbox + '/' + f));
    if (doc.isNil() || !Number(doc.pageCount) || doc.isLocked) { say(`SKIPPED ${f}: this PDF does not open.`); continue; }
    const n = Number(doc.pageCount), jobs = [];
    for (let i = 0; i < n; i++) {
      const p = doc.pageAtIndex(i), b = p.boundsForBox($.kPDFDisplayBoxCropBox), t = p.rotation % 180 !== 0;
      const wide = (t ? b.size.height / b.size.width : b.size.width / b.size.height) > 1.15;    // a double page
      if (wide) jobs.push([p, 1], [p, 2]); else jobs.push([p, 0]);
    }
    if (jobs.length < 4) { say(`SKIPPED ${f}: a magazine needs 4 pages or more, this one has ${jobs.length}.`); continue; }
    const out = `${root}/media/magazines/${id}`, tmp = `${out}.new`;
    fm.removeItemAtPathError(tmp, null); fm.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(tmp, true, $(), null);
    let shape = 0;
    jobs.forEach(([p, part], i) => { shape = draw(p, part, `${tmp}/${String(i + 1).padStart(2, '0')}.jpg`); });
    fm.copyItemAtPathToPathError(inbox + '/' + f, `${tmp}/${id}.pdf`, null);
    const mb = Number(ObjC.unwrap(fm.attributesOfItemAtPathError(`${tmp}/${id}.pdf`, null).objectForKey($.NSFileSize))) / 1e6;
    fm.removeItemAtPathError(out, null); fm.moveItemAtPathToPathError(tmp, out, null);
    let x = data.issues.find((y) => y.id === id);
    if (!x) { x = { id }; data.issues.push(x); const t = data.projects.find((p) => p.id === id).tiles.find((y) => y.type === 'image'); if (t) x.photo = t.src; }
    x.pages = jobs.length; x.ext = 'jpg'; x.v = Math.floor(Date.now() / 1000); x.pdf = Math.max(.1, Math.round(mb * 10) / 10); changed = true;
    say(`ADDED ${id}: ${jobs.length} pages, and the PDF to download (${x.pdf} MB)`);
    if (mb > 25) say(`  Note: this PDF is big, so it downloads slowly. Export it smaller, under 25 MB is good.`);
    if (jobs.length % 2) say(`  Note: ${jobs.length} is an odd number, so the back cover will be blank. For print, use 8, 12, 16, 20 or 24 pages.`);
    if (Math.abs(shape - 297 / 225) > .03) say(`  Note: these pages are not 225 x 297 mm in shape, so the website stretches them to fit.`);
  }
  if (changed) { write(json, JSON.stringify(data, null, 2) + (text.endsWith('\n') ? '\n' : '')); say('Done. Look at http://localhost:8095/ before you publish.'); }
}
