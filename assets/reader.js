(() => {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const THEMES = ['paper', 'dark', 'light']
  const THEME_LABELS = {
    paper: 'Nền giấy ấm (bấm đổi sang Tối)',
    dark: 'Nền tối (bấm đổi sang Sáng)',
    light: 'Nền sáng (bấm đổi sang Giấy ấm)'
  }

  function get(key) {
    try { return localStorage.getItem('txtl.' + key) } catch { return null }
  }
  function save(key, value) {
    try { localStorage.setItem('txtl.' + key, value) } catch {}
  }

  // Theme initialization (default: paper in light mode, dark in system dark mode)
  let theme = get('theme')
  function activeTheme() {
    if (theme && THEMES.includes(theme)) return theme
    return system.matches ? 'dark' : 'paper'
  }
  function paintTheme() {
    const t = activeTheme()
    root.dataset.theme = t
    const btn = document.querySelector('#theme')
    if (btn) {
      btn.title = THEME_LABELS[t]
      btn.setAttribute('aria-label', THEME_LABELS[t])
    }
  }
  paintTheme()
  system.addEventListener?.('change', paintTheme)

  // Font family toggle (serif / sans)
  let font = get('font') === 'sans' ? 'sans' : 'serif'
  function paintFont() {
    root.dataset.font = font
    const btn = document.querySelector('#font-toggle')
    if (btn) {
      const label = font === 'serif' ? 'Đổi sang chữ không chân' : 'Đổi sang chữ có chân'
      btn.title = label
      btn.setAttribute('aria-label', label)
    }
  }
  paintFont()

  // Text size control (16px - 28px)
  const defaultSize = window.innerWidth <= 620 ? 18.5 : 19.5
  let size = Math.min(28, Math.max(16, Number(get('size')) || defaultSize))
  function resize() {
    root.style.setProperty('--size', size + 'px')
    document.querySelectorAll('[data-step]').forEach(btn => {
      btn.disabled = Number(btn.dataset.step) < 0 ? size <= 16 : size >= 28
    })
  }

  // Track read chapters & last visited
  function getReadSet() {
    try { return new Set(JSON.parse(get('read') || '[]')) } catch { return new Set() }
  }
  function markRead(id) {
    const s = getReadSet()
    s.add(id)
    save('read', JSON.stringify([...s]))
  }

  root.classList.add('js')

  document.addEventListener('DOMContentLoaded', () => {
    paintTheme()
    paintFont()
    resize()

    // Theme cycler
    const themeBtn = document.querySelector('#theme')
    if (themeBtn) {
      themeBtn.onclick = () => {
        const idx = THEMES.indexOf(activeTheme())
        theme = THEMES[(idx + 1) % THEMES.length]
        paintTheme()
        save('theme', theme)
      }
    }

    // Font toggler
    const fontBtn = document.querySelector('#font-toggle')
    if (fontBtn) {
      fontBtn.onclick = () => {
        font = font === 'serif' ? 'sans' : 'serif'
        paintFont()
        save('font', font)
      }
    }

    // Size buttons
    document.querySelectorAll('[data-step]').forEach(btn => {
      btn.onclick = () => {
        size = Math.min(28, Math.max(16, +(size + Number(btn.dataset.step)).toFixed(1)))
        resize()
        save('size', size)
      }
    })

    // Chapter page logic: progress bar, auto-hide bar, scroll resume, drawer
    const chId = document.body.dataset.chapter
    const chTitle = document.body.dataset.title
    const chHref = document.body.dataset.href

    if (chId) {
      markRead(chId)
      save('last', JSON.stringify({ id: chId, title: chTitle || '', href: chHref || '' }))

      // Restore scroll position if returning to same chapter
      const savedPct = Number(get('scroll.' + chId) || 0)
      if (savedPct > 0.04 && savedPct < 0.96 && !location.hash) {
        requestAnimationFrame(() => {
          const maxScroll = document.documentElement.scrollHeight - window.innerHeight
          if (maxScroll > 200) window.scrollTo(0, Math.round(maxScroll * savedPct))
        })
      }

      const bar = document.querySelector('.bar')
      const progress = document.querySelector('.progress')
      let lastY = window.scrollY
      let saveTimer = null

      window.addEventListener('scroll', () => {
        const y = window.scrollY
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
        const pct = Math.min(1, Math.max(0, y / max))
        if (progress) progress.style.width = (pct * 100).toFixed(2) + '%'

        // Auto-hide sticky bar on scroll down after 120px, reveal immediately on scroll up
        if (bar && !document.querySelector('.drawer.open')) {
          if (y > 120 && y > lastY + 8) bar.classList.add('is-hidden')
          else if (y < lastY - 6 || y < 80) bar.classList.remove('is-hidden')
        }
        lastY = y

        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => save('scroll.' + chId, pct.toFixed(4)), 250)
      }, { passive: true })

      // Drawer open/close
      const drawer = document.querySelector('#drawer')
      const backdrop = document.querySelector('#drawer-backdrop')
      const openBtn = document.querySelector('#toc-btn')
      const closeBtn = document.querySelector('#drawer-close')

      function setDrawer(open) {
        if (!drawer || !backdrop) return
        drawer.classList.toggle('open', open)
        backdrop.classList.toggle('open', open)
        drawer.setAttribute('aria-hidden', String(!open))
        if (open && bar) bar.classList.remove('is-hidden')
        document.body.style.overflow = open ? 'hidden' : ''
      }

      openBtn?.addEventListener('click', () => setDrawer(true))
      closeBtn?.addEventListener('click', () => setDrawer(false))
      backdrop?.addEventListener('click', () => setDrawer(false))
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && drawer?.classList.contains('open')) setDrawer(false)
      })
    }

    // Home page logic: show "Đọc tiếp" CTA & highlight read/current chapters
    if (document.body.classList.contains('home')) {
      const readSet = getReadSet()
      let last = null
      try { last = JSON.parse(get('last') || 'null') } catch {}

      document.querySelectorAll('.contents a[data-id]').forEach(a => {
        const id = a.dataset.id
        if (last && last.id === id) a.classList.add('is-current')
        else if (readSet.has(id)) a.classList.add('is-read')
      })

      if (last && last.href && last.id) {
        // Only show resume if target chapter still exists in current TOC
        const exists = document.querySelector(`.contents a[data-id="${last.id}"]`)
        const startNav = document.querySelector('.start')
        if (exists && startNav) {
          const resume = document.createElement('a')
          resume.href = last.href
          resume.className = 'resume'
          resume.textContent = `Đọc tiếp Chương ${Number(last.id.replace(/\D/g, ''))} →`
          startNav.prepend(resume)
        }
      }
    }
  })
})()
