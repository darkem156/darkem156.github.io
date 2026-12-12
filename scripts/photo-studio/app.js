const status = document.querySelector('#status')
const groups = document.querySelector('#groups')
const groupTemplate = document.querySelector('#group')
const slotTemplate = document.querySelector('#slot')

function isFileDrop(event) {
  return event.dataTransfer?.types.includes('Files')
}

for (const type of ['dragover', 'drop']) {
  document.addEventListener(type, event => {
    if (isFileDrop(event)) event.preventDefault()
  })
}

async function webp(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 30 * 1024 * 1024) {
    throw new Error('Selecciona un JPG, PNG o WebP de hasta 30 MB.')
  }
  const bitmap = await createImageBitmap(file)
  try {
    const ratio = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .9))
    if (!image || image.type !== 'image/webp') throw new Error('No se pudo convertir la imagen a WebP.')
    return image
  } finally {
    bitmap.close()
  }
}

function renderSlot(slot, exists) {
  const form = slotTemplate.content.firstElementChild.cloneNode(true)
  const preview = form.querySelector('.preview')
  const img = preview.querySelector('img')
  const input = form.querySelector('input')
  const button = form.querySelector('button')
  const message = form.querySelector('.slot-status')
  const label = form.querySelector('label')
  let createdUrl
  let revision = 0
  let pending

  label.textContent = slot.es
  label.htmlFor = input.id = slot.id
  img.alt = slot.es

  function display(savedUrl) {
    if (createdUrl) {
      URL.revokeObjectURL(createdUrl)
      createdUrl = undefined
    }
    img.src = pending ? (createdUrl = URL.createObjectURL(pending)) : savedUrl
    preview.hidden = !pending && !exists
    button.textContent = exists ? 'Reemplazar foto local' : 'Guardar en ficha local'
  }

  const savedUrl = `/photos/${slot.id}.webp`
  form.querySelector('.file-note').textContent = `src/assets/case-photos/${slot.id}.webp`
  if (exists) display(savedUrl)

  async function prepare(file) {
    const selection = ++revision
    pending = undefined
    button.disabled = true
    display(savedUrl)
    message.textContent = file ? 'Preparando vista previa…' : ''
    if (!file) return
    try {
      const image = await webp(file)
      if (selection !== revision) return
      pending = image
      display(savedUrl)
      button.disabled = false
      message.textContent = `Vista previa lista. Pulsa «${button.textContent}».`
    } catch (error) {
      if (selection === revision) message.textContent = error.message
    }
  }

  input.addEventListener('change', () => { void prepare(input.files[0]) })
  form.addEventListener('dragover', event => {
    if (!isFileDrop(event) || input.disabled) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    form.dataset.dragOver = 'true'
  })
  form.addEventListener('dragleave', event => {
    if (!form.contains(event.relatedTarget)) delete form.dataset.dragOver
  })
  form.addEventListener('drop', event => {
    if (!isFileDrop(event)) return
    event.preventDefault()
    delete form.dataset.dragOver
    if (input.disabled) return
    const files = event.dataTransfer.files
    if (files.length !== 1) {
      message.textContent = 'Suelta una imagen a la vez en esta ficha.'
      return
    }
    input.value = ''
    void prepare(files[0])
  })

  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (!pending || button.disabled) return
    input.disabled = button.disabled = true
    message.textContent = 'Guardando…'
    try {
      const response = await fetch(`/api/photos/${slot.id}`, { method: 'POST', body: pending })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      exists = true
      pending = undefined
      input.value = ''
      display(`${result.url}?t=${Date.now()}`)
      message.textContent = 'Guardada en la ficha local.'
    } catch (error) {
      message.textContent = error.message
    } finally {
      input.disabled = false
      button.disabled = !pending
    }
  })

  return form
}

try {
  const response = await fetch('/api/photos')
  if (!response.ok) throw new Error('No se pudieron cargar las fichas.')
  const data = await response.json()
  for (const group of data.groups) {
    const card = groupTemplate.content.firstElementChild.cloneNode(true)
    card.querySelector('h2').textContent = group.name
    const link = new URL(data.projectUrl)
    link.hash = group.anchor
    card.querySelector('a').href = link.href
    const slots = card.querySelector('.slots')
    for (const slot of group.slots) slots.append(renderSlot(slot, data.existing.includes(slot.id)))
    groups.append(card)
  }
  status.textContent = ''
} catch (error) {
  status.textContent = error.message
}
