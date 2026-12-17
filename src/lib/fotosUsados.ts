import imageCompression from 'browser-image-compression'
import { adminFetch } from '@/lib/adminFetch'

const OBJETIVO_MB = 2
const LIMITE_BYTES = 5 * 1024 * 1024

async function comprimirImagen(file: File): Promise<File> {
  let resultado = file
  if (file.size > OBJETIVO_MB * 1024 * 1024 && /^image\/(jpe?g|png)$/i.test(file.type)) {
    try {
      const comprimida = await imageCompression(file, {
        maxSizeMB: OBJETIVO_MB,
        maxWidthOrHeight: 2560,
        initialQuality: 0.9,
        useWebWorker: true,
      })
      if (comprimida.size > 0 && comprimida.size < file.size && comprimida.type === file.type) {
        resultado = comprimida
      }
    } catch {
      // Si falla la compresión, el original todavía puede cumplir el límite.
    }
  }
  if (resultado.size > LIMITE_BYTES) throw new RangeError('La imagen supera los 5 MB')
  return resultado
}

export async function subirFotoUsado(file: File): Promise<string> {
  const archivo = await comprimirImagen(file)
  const fd = new FormData()
  fd.append('files', archivo, file.name)
  const res = await adminFetch('/admin/imagenes/upload?carpeta=usados', {
    method: 'POST',
    body: fd,
  })
  if (!res.ok) throw new Error('Error al subir')
  const { urls } = await res.json()
  if (typeof urls?.[0] !== 'string' || !urls[0]) throw new Error('Falta la URL de la foto')
  return urls[0]
}

// Limitar también las compresiones simultáneas para reducir el consumo de memoria.
export async function procesarFotos<T>(items: T[], worker: (item: T) => Promise<void>) {
  const limit = 3
  let cursor = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++]
      await worker(item)
    }
  })
  await Promise.all(runners)
}
