'use client'

import { useState } from 'react'
import { Download, Heart } from 'lucide-react'

const moments = [
  { image: '/album/recuerdo-de-infancia.jpg', alt: 'Retrato tuyo de pequeña, sonriendo a la cámara', phrase: 'Desde siempre, mi sonrisa favorita.', title: 'Tu luz de siempre', style: 'keepsake' },
  { image: '/album/tarde-de-lluvia.jpg', alt: 'Disfrutando de un día lluvioso en una cancha al aire libre', phrase: 'Hasta los días grises se vuelven bonitos contigo.', title: 'Un día cualquiera, nuestro', style: 'rainy-day' },
  { image: '/album/tu-sonrisa.jpg', alt: 'Un primer plano tuyo sonriendo con tus auriculares puestos', phrase: 'Tu risa siempre encuentra el camino hasta mí.', title: 'Esa sonrisa tuya', style: 'soundtrack' },
  { image: '/album/entre-arboles.jpg', alt: 'Un paseo tuyo entre árboles y rocas', phrase: 'Qué suerte que el mundo tenga tus pasos.', title: 'A tu propio ritmo', style: 'wildflower' },
  { image: '/album/navidad-en-casa.jpg', alt: 'Un retrato frente al espejo junto al árbol decorado de Navidad', phrase: 'Mi lugar favorito siempre será cerca de ti.', title: 'Navidad en casa', style: 'christmas' },
] as const

export function LoveAlbum() {
  const [saving, setSaving] = useState<number | null>(null)
  const [message, setMessage] = useState('')

  async function downloadMoment(index: number) {
    const moment = moments[index]
    setSaving(index)
    setMessage('')
    try {
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.src = moment.image
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('No se pudo cargar la foto'))
      })

      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('No se pudo preparar la descarga')
      context.drawImage(image, 0, 0)
      const overlayHeight = Math.round(canvas.height * 0.28)
      const gradient = context.createLinearGradient(0, canvas.height - overlayHeight, 0, canvas.height)
      gradient.addColorStop(0, 'rgba(17, 38, 29, 0)')
      gradient.addColorStop(1, 'rgba(17, 38, 29, 0.82)')
      context.fillStyle = gradient
      context.fillRect(0, canvas.height - overlayHeight, canvas.width, overlayHeight)
      const padding = Math.round(canvas.width * 0.07)
      const fontSize = Math.max(20, Math.round(canvas.width * (moment.style === 'soundtrack' ? 0.052 : 0.045)))
      const colors = { keepsake: '#fff7e7', 'rainy-day': '#f2f8ff', soundtrack: '#fff5f5', wildflower: '#f4ffe9', christmas: '#fff0c9' }
      context.textAlign = moment.style === 'rainy-day' ? 'center' : 'left'
      context.textBaseline = 'bottom'
      context.fillStyle = colors[moment.style]
      context.font = `${moment.style === 'soundtrack' ? '600' : 'italic'} ${fontSize}px ${moment.style === 'christmas' ? 'Georgia, serif' : 'Georgia, serif'}`
      context.shadowColor = 'rgba(0,0,0,.24)'
      context.shadowBlur = moment.style === 'wildflower' ? 2 : 5
      const x = moment.style === 'rainy-day' ? canvas.width / 2 : padding
      context.fillText(moment.phrase, x, canvas.height - padding, canvas.width - padding * 2)

      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('No se pudo crear la imagen')), 'image/jpeg', 0.94))
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `un-recuerdo-${index + 1}.jpg`
      link.click()
      URL.revokeObjectURL(url)
      setMessage('Foto guardada con su frase.')
    } catch {
      setMessage('No pudimos preparar la descarga. Inténtalo otra vez.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <section className="love-album" aria-label="Álbum de cinco recuerdos">
      <div className="album-note"><Heart size={17} fill="currentColor" aria-hidden="true" /><p>Un pequeño álbum para que te lleves estas fotos contigo. Guarda cada una con su frase.</p></div>
      <div className="love-album-grid">
        {moments.map((moment, index) => (
          <article className={`love-album-card love-album-${moment.style}`} key={moment.image}>
            <div className="love-album-photo">
              <img src={moment.image} alt={moment.alt} />
              <p>{moment.phrase}</p>
            </div>
            <div className="love-album-card-footer">
              <span>{moment.title}</span>
              <button type="button" onClick={() => void downloadMoment(index)} disabled={saving !== null} aria-label={`Guardar foto: ${moment.title}`}>
                <Download size={15} aria-hidden="true" /> {saving === index ? 'Preparando…' : 'Guardar foto'}
              </button>
            </div>
          </article>
        ))}
      </div>
      <p className="album-download-status" role="status" aria-live="polite">{message}</p>
    </section>
  )
}
