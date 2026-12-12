import { useEffect, useState, useSyncExternalStore } from 'react'
import { getQwenState, previousQwenPhase, startQwen, stopQwen, subscribeQwen } from '../engine/qwenExperiment'
import { useLanguage } from '../state/usePortfolioState'
import './qwenExperiment.css'

type FrameStats = { fps: number; longest: number; stalled: number }
const mb = (value: number) => `${(value / 1_000_000).toFixed(1)} MB`
const duration = (value?: number) => value === undefined ? '—' : value < 1000 ? `${Math.round(value)} ms` : `${(value / 1000).toFixed(2)} s`

export default function QwenExperimentPanel() {
  const { language } = useLanguage()
  const es = language === 'es'
  const state = useSyncExternalStore(subscribeQwen, getQwenState)
  const [interrupted] = useState(previousQwenPhase)
  const [frames, setFrames] = useState<FrameStats>()
  const [expanded, setExpanded] = useState(true)
  const last = state.trials[state.trials.length - 1]
  const secure = window.isSecureContext
  const hasGpu = secure && 'gpu' in navigator
  const heapBytes = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize
  const canStop = state.phase === 'loading' || state.phase === 'ready' || state.phase === 'running'

  useEffect(() => {
    if (state.phase !== 'loading' && state.phase !== 'running') return
    let animation = 0
    let previous = performance.now()
    let started = previous
    let longest = 0
    let stalled = 0
    let frameCount = 0
    let visible = !document.hidden

    function measure(now: number) {
      if (document.hidden) visible = false
      else {
        if (visible) {
          const gap = now - previous
          longest = Math.max(longest, gap)
          if (gap > 50) stalled++
          frameCount++
        } else started = now
        visible = true
        if (now - started > 1000) {
          setFrames({ fps: Math.round(frameCount * 1000 / (now - started)), longest: Math.round(longest), stalled })
          started = now
          frameCount = 0
        }
      }
      previous = now
      animation = requestAnimationFrame(measure)
    }

    animation = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(animation)
  }, [state.phase])

  function exportReport() {
    const report = {
      model: state.device === 'wasm' ? 'Qwen3.5-0.8B-GGUF' : 'Qwen3.5-0.8B-Text-ONNX',
      time: new Date().toISOString(),
      browser: navigator.userAgent,
      secure, hasGpu, interrupted, heapBytes, frames, ...state,
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'portfolio-qwen-iphone.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const status = state.phase === 'loading' ? (es ? 'Cargando modelo…' : 'Loading model…')
    : state.phase === 'running' ? (es ? 'Qwen está eligiendo la acción…' : 'Qwen is choosing an action…')
    : state.phase === 'ready' ? (es ? 'Qwen activo en la consola' : 'Qwen active in the console')
    : state.phase === 'error' ? (es ? 'Qwen se detuvo · embeddings activos' : 'Qwen stopped · embeddings active')
    : (es ? 'Embeddings activos' : 'Embeddings active')

  return <aside className="qwen-lab" aria-label={es ? 'Prueba de Qwen' : 'Qwen experiment'}>
    <header>
      <strong>Qwen 3.5 0.8B · {state.device === 'wasm' || !hasGpu ? 'CPU / WASM' : 'WebGPU'}{state.dtype && ` · ${state.dtype}`}</strong>
      <button type="button" aria-expanded={expanded} aria-controls="qwen-lab-details" onClick={() => setExpanded(!expanded)}>
        {expanded ? (es ? 'Minimizar' : 'Minimize') : (es ? 'Ver métricas' : 'Show metrics')}
      </button>
    </header>
    <p className="qwen-lab-status" role="status">{status}</p>
    <div id="qwen-lab-details" hidden={!expanded}>
      {!hasGpu && <p>{es ? 'Este navegador puede probar Qwen por CPU. Puede tardar más.' : 'You can try Qwen on the CPU here. It may take longer.'}</p>}
      {interrupted && <p>{es ? 'La sesión anterior quedó interrumpida.' : 'The previous session was interrupted.'} <code>{interrupted}</code></p>}
      {state.error && <p className="qwen-lab-error">{state.error}</p>}
      <dl>
        <div><dt>{es ? 'Pesos leídos' : 'Weights read'}</dt><dd>{mb(state.weightBytes)} / {mb(state.weightTarget)}</dd></div>
        <div><dt>{es ? 'Lectura de pesos' : 'Weight read time'}</dt><dd>{duration(state.weightReadMs)}</dd></div>
        <div><dt>{es ? 'Carga total' : 'Total load'}</dt><dd>{duration(state.loadMs)}</dd></div>
        <div><dt>{es ? 'Última consulta' : 'Last query'}</dt><dd>{duration(last?.totalMs)}</dd></div>
        <div><dt>{es ? 'Inferencia Qwen' : 'Qwen inference'}</dt><dd>{duration(last?.inferenceMs)}{last ? ` · ${last.tokens} tokens` : ''}</dd></div>
        <div><dt>{es ? 'FPS bajo carga' : 'FPS under load'}</dt><dd>{frames ? `${frames.fps} FPS · ${frames.longest} ms máx.` : '—'}</dd></div>
        <div><dt>{es ? 'Heap JS' : 'JS heap'}</dt><dd>{heapBytes === undefined ? (es ? 'Sin lectura' : 'Unavailable') : mb(heapBytes)}</dd></div>
        <div><dt>{es ? 'Límite por búfer GPU' : 'GPU buffer limit'}</dt><dd>{state.maxBufferSize ? mb(state.maxBufferSize) : '—'}</dd></div>
      </dl>
      <div className="qwen-lab-actions">
        {canStop
          ? <button type="button" onClick={stopQwen}>{es ? 'Detener Qwen' : 'Stop Qwen'}</button>
          : <button type="button" onClick={() => { setFrames(undefined); void startQwen(!hasGpu) }}>
            {hasGpu
              ? (es ? 'Cargar Qwen (~470–551 MB)' : 'Load Qwen (~470–551 MB)')
              : (es ? 'Probar Qwen por CPU (~441 MB)' : 'Try Qwen on CPU (~441 MB)')}
          </button>}
        <button type="button" onClick={exportReport}>{es ? 'Descargar reporte' : 'Download report'}</button>
      </div>
    </div>
  </aside>
}
