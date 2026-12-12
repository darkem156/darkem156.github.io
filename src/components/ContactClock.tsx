import { useEffect, useRef, useState } from 'react'
import type { Language } from '../state/usePortfolioState'

const cancunTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Cancun', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

export default function ContactClock({ language, paused }: { language: Language; paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [time, setTime] = useState(() => cancunTime.format(new Date()))
  const [hours, minutes, seconds] = time.split(':').map(Number)

  useEffect(() => {
    const clock = ref.current
    if (!clock) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let timer: number | undefined
    const refresh = () => setTime(cancunTime.format(new Date()))
    function sync() {
      window.clearInterval(timer)
      if (!visible || document.hidden) return
      refresh()
      if (!paused) timer = window.setInterval(refresh, reduced.matches ? 15000 : 500)
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(clock)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
      window.clearInterval(timer)
    }
  }, [paused])

  return <div className="contact-clock" ref={ref}>
    <svg viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="64" cy="64" r="59" className="clock-ring" />
      <circle cx="64" cy="64" r="43" className="clock-dial" />
      <circle cx="64" cy="64" r="53" pathLength="60" className="clock-ticks" />
      <path d="M 64 64 V 41" transform={`rotate(${(hours % 12) * 30 + minutes / 2} 64 64)`} className="clock-hour" />
      <path d="M 64 64 V 31" transform={`rotate(${minutes * 6} 64 64)`} className="clock-minute" />
      <path d="M 64 71 V 19" transform={`rotate(${seconds * 6} 64 64)`} className="clock-second" />
      <circle cx="64" cy="64" r="2.5" className="clock-pin" />
    </svg>
    <div>
      <p>{language === 'es' ? 'Hora local · Cancún' : 'Local time · Cancún'}</p>
      <time dateTime={time}>{time.slice(0, 5)}<span className="clock-seconds">:{time.slice(6)}</span></time>
    </div>
  </div>
}
