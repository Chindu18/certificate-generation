import JSZip from 'jszip'
import { saveAs } from 'file-saver'

export async function saveZip(files, zipName = 'certificates.zip') {
  const zip = new JSZip()
  for (const f of files) {
    zip.file(f.name, f.blob)
  }
  const blob = await zip.generateAsync({ type: 'blob' })
  saveAs(blob, zipName)
}
