(() => {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  function get(key) {
    try { return localStorage.getItem('txtl.' + key) } catch { return null }
  }
  function save(key, value) {
    try { localStorage.setItem('txtl.' + key, value) } catch {}
  }
  let theme = get('theme')
  function paint() {
    root.dataset.theme = theme || (system.matches ? 'dark' : 'light')
  }
  paint()
  system.addEventListener?.('change', paint)
  let size = Math.min(30, Math.max(16, Number(get('size')) || 20))
  function resize() {
    root.style.setProperty('--size', size + 'px')
    document.querySelectorAll('[data-step]').forEach(button => {
      button.disabled = Number(button.dataset.step) < 0 ? size <= 16 : size >= 30
    })
  }
  root.classList.add('js')
  document.addEventListener('DOMContentLoaded', () => {
    resize()
    document.querySelector('#theme').onclick = () => {
      theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
      paint()
      save('theme', theme)
    }
    document.querySelectorAll('[data-step]').forEach(button => {
      button.onclick = () => {
        size += Number(button.dataset.step)
        resize()
        save('size', size)
      }
    })
  })
})()
