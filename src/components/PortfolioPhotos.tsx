import photoSlots from '../data/photoSlots.json'
import type { Language } from '../state/usePortfolioState'
import './portfolio-photos.css'

const photos = import.meta.glob<string>('../assets/case-photos/*.webp', { eager: true, query: '?url', import: 'default' })

export default function PortfolioPhotos({ anchor, language }: { anchor: string; language: Language }) {
  const group = photoSlots.find(item => item.anchor === anchor)
  const gallery = group?.slots.flatMap(slot => {
    const url = photos[`../assets/case-photos/${slot.id}.webp`]
    return url ? [{ id: slot.id, url, caption: slot[language] }] : []
  })
  if (!gallery?.length) return null

  return <div className={anchor === 'contact' ? 'portfolio-photos contact-portrait' : 'portfolio-photos'} role={anchor === 'contact' ? undefined : 'region'} aria-label={
    anchor === 'contact' ? undefined : language === 'es' ? 'Fotos y capturas del proyecto' : 'Project photos and screenshots'
  }>
    {gallery.map(({ id, url, caption }) => <figure key={id}>
      <a href={url} target="_blank" rel="noopener" aria-label={language === 'es' ? `Ampliar: ${caption}` : `Enlarge: ${caption}`}>
        <img src={url} alt={caption} loading="lazy" decoding="async" />
      </a>
      {anchor !== 'contact' && <figcaption>{caption}</figcaption>}
    </figure>)}
  </div>
}
