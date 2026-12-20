// pdf.js se carga una sola vez y solo cuando algún visor lo necesita.
let promesa
export function cargarPdfjs() {
  promesa ??= Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    return pdfjs
  })
  return promesa
}
