import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = [
    "previewCanvas",
    "previewStage",
    "cssOutput",
    "dummyCountLabel",
    "speakingCountLabel",
    "muteCountLabel",
    "copyStatus"
  ]

  connect() {
    this.fields = Array.from(this.element.querySelectorAll("[data-vcast-field]"))
    this.defaults = new Map()
    this.fields.forEach((field) => {
      this.defaults.set(field.dataset.vcastField, this.readFieldValue(field))
    })
    this.pendingScale = false
    this.resizeObserver = new ResizeObserver(() => this.updateStageScale())
    this.resizeObserver.observe(this.previewCanvasTarget)
    this.update()
  }

  disconnect() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
    }
  }

  update() {
    const raw = this.collectSettings()
    const settings = this.normalize(raw)
    this.updatePreviewLabels(settings.preview)

    const css = this.buildCss(settings)
    this.cssOutputTarget.value = css
    this.renderPreview(settings, css)
  }

  resetDefaults() {
    this.fields.forEach((field) => {
      const key = field.dataset.vcastField
      const value = this.defaults.get(key)
      if (field.type === "checkbox") {
        field.checked = Boolean(value)
      } else {
        field.value = value
      }
    })
    this.copyStatusTarget.textContent = "初期値に戻しました"
    this.update()
  }

  copyCss() {
    const css = this.cssOutputTarget.value
    if (!navigator.clipboard?.writeText) {
      this.copyStatusTarget.textContent = "コピーに失敗しました"
      return
    }
    navigator.clipboard.writeText(css).then(
      () => {
        this.copyStatusTarget.textContent = "CSSをコピーしました"
      },
      () => {
        this.copyStatusTarget.textContent = "コピーに失敗しました"
      }
    )
  }

  collectSettings() {
    const data = {}
    this.fields.forEach((field) => {
      const path = field.dataset.vcastField
      const value = this.readFieldValue(field)
      this.assignPath(data, path, value)
    })
    return data
  }

  readFieldValue(field) {
    if (field.type === "checkbox") {
      return field.checked
    }
    return field.value
  }

  assignPath(target, path, value) {
    const keys = path.split(".")
    let current = target
    keys.forEach((key, index) => {
      if (index === keys.length - 1) {
        current[key] = value
      } else {
        if (!current[key]) {
          current[key] = {}
        }
        current = current[key]
      }
    })
  }

  normalize(raw) {
    const num = (path, options) => this.normalizeNumber(raw, path, options)
    const str = (path) => this.normalizeString(raw, path)
    const bool = (path) => Boolean(this.readPath(raw, path))

    const layout = {
      top_offset_px: num("layout.top_offset_px", { min: 0, max: 400, integer: true }),
      side_mode: this.normalizeSideMode(str("layout.side_mode")),
      side_padding_px: num("layout.side_padding_px", { min: 0, max: 400, integer: true }),
      left_padding_px: num("layout.left_padding_px", { min: 0, max: 400, integer: true }),
      right_padding_px: num("layout.right_padding_px", { min: 0, max: 400, integer: true }),
      block_max_width_px: num("layout.block_max_width_px", { min: 640, max: 1920, integer: true }),
      block_max_height_px: num("layout.block_max_height_px", { min: 120, max: 900, integer: true })
    }
    if (layout.side_mode === "linked") {
      layout.left_padding_px = layout.side_padding_px
      layout.right_padding_px = layout.side_padding_px
    }

    const grid = {
      gap_px: num("grid.gap_px", { min: 0, max: 80, integer: true }),
      card_min_px: num("grid.card_min_px", { min: 160, max: 560, integer: true }),
      card_max_px: num("grid.card_max_px", { min: 200, max: 700, integer: true })
    }
    grid.card_max_px = Math.max(grid.card_max_px, grid.card_min_px)

    const card_outer = {
      padding_y_px: num("card_outer.padding_y_px", { min: 0, max: 60, integer: true }),
      padding_x_px: num("card_outer.padding_x_px", { min: 0, max: 80, integer: true }),
      radius_px: num("card_outer.radius_px", { min: 0, max: 40, integer: true }),
      bg_rgba: str("card_outer.bg_rgba"),
      border_rgba: str("card_outer.border_rgba"),
      shadow_preset: str("card_outer.shadow_preset")
    }

    const card_inner = {
      inner_gap_px: num("card_inner.inner_gap_px", { min: 0, max: 40, integer: true }),
      name_align: this.normalizeAlign(str("card_inner.name_align")),
      name_max_em: num("card_inner.name_max_em", { min: 6, max: 24, integer: false })
    }

    const avatar = {
      size_px: num("avatar.size_px", { min: 32, max: 120, integer: true }),
      radius_px: num("avatar.radius_px", { min: 0, max: 40, integer: true })
    }

    const speaking = {
      enabled: bool("speaking.enabled"),
      bounce_px: num("speaking.bounce_px", { min: 0, max: 24, integer: true }),
      scale: num("speaking.scale", { min: 1, max: 1.3, integer: false }),
      ring_size_px: num("speaking.ring_size_px", { min: 0, max: 12, integer: true }),
      ring_color_hex: str("speaking.ring_color_hex"),
      glow_px: num("speaking.glow_px", { min: 0, max: 40, integer: true })
    }

    const name = {
      font_px: num("name.font_px", { min: 12, max: 32, integer: true }),
      bg_rgba: str("name.bg_rgba"),
      color_hex: str("name.color_hex"),
      radius_px: num("name.radius_px", { min: 0, max: 24, integer: true }),
      padding_y_px: num("name.padding_y_px", { min: 0, max: 20, integer: true }),
      padding_x_px: num("name.padding_x_px", { min: 0, max: 30, integer: true })
    }

    const mute = {
      enabled: bool("mute.enabled"),
      opacity: num("mute.opacity", { min: 0, max: 1, integer: false }),
      saturation: num("mute.saturation", { min: 0, max: 1, integer: false }),
      brightness: num("mute.brightness", { min: 0, max: 1, integer: false })
    }

    const preview = {
      dummy_count: num("preview.dummy_count", { min: 1, max: 20, integer: true }),
      speaking_count: num("preview.speaking_count", { min: 0, max: 5, integer: true }),
      mute_count: num("preview.mute_count", { min: 0, max: 5, integer: true })
    }
    preview.speaking_count = Math.min(preview.speaking_count, preview.dummy_count)
    preview.mute_count = Math.min(preview.mute_count, preview.dummy_count)

    return {
      layout,
      grid,
      card_outer,
      card_inner,
      avatar,
      speaking,
      name,
      mute,
      preview,
      streamkit_url: str("streamkit_url")
    }
  }

  normalizeNumber(raw, path, options) {
    const fallback = this.normalizeDefaultNumber(path)
    const value = parseFloat(this.readPath(raw, path))
    if (Number.isNaN(value)) {
      return fallback
    }
    let normalized = value
    if (options.integer) {
      normalized = Math.round(normalized)
    }
    if (typeof options.min === "number") {
      normalized = Math.max(options.min, normalized)
    }
    if (typeof options.max === "number") {
      normalized = Math.min(options.max, normalized)
    }
    return normalized
  }

  normalizeDefaultNumber(path) {
    const fallback = this.defaults.get(path)
    const value = parseFloat(fallback)
    return Number.isNaN(value) ? 0 : value
  }

  normalizeString(raw, path) {
    const value = this.readPath(raw, path)
    if (value === undefined || value === null || value === "") {
      return String(this.defaults.get(path) || "")
    }
    return String(value).trim()
  }

  normalizeAlign(value) {
    switch (value) {
      case "right":
      case "center":
      case "left":
        return value
      default:
        return "left"
    }
  }

  normalizeSideMode(value) {
    return value === "split" ? "split" : "linked"
  }

  readPath(target, path) {
    const keys = path.split(".")
    let current = target
    for (const key of keys) {
      if (!current || typeof current !== "object") {
        return undefined
      }
      current = current[key]
    }
    return current
  }

  updatePreviewLabels(preview) {
    this.dummyCountLabelTarget.textContent = `${preview.dummy_count}人`
    this.speakingCountLabelTarget.textContent = `${preview.speaking_count}人`
    this.muteCountLabelTarget.textContent = `${preview.mute_count}人`
  }

  buildCss(settings) {
    const shadow = this.shadowValue(settings.card_outer.shadow_preset)
    const contentAlign = this.alignValue(settings.card_inner.name_align)
    const textAlign = settings.card_inner.name_align
    const speakingAnimation = settings.speaking.enabled
      ? "vcast-bounce 0.6s ease-in-out infinite"
      : "none"
    const speakingScale = settings.speaking.enabled ? settings.speaking.scale : 1
    const ringSize = settings.speaking.enabled ? settings.speaking.ring_size_px : 0
    const glow = settings.speaking.enabled ? settings.speaking.glow_px : 0
    const muteOpacity = settings.mute.enabled ? settings.mute.opacity : 1
    const muteSaturation = settings.mute.enabled ? settings.mute.saturation : 1
    const muteBrightness = settings.mute.enabled ? settings.mute.brightness : 1
    const muteFilter = settings.mute.enabled
      ? `saturate(${muteSaturation}) brightness(${muteBrightness})`
      : "none"

    return `
:root {
  --vcast-top-offset: ${settings.layout.top_offset_px}px;
  --vcast-left-padding: ${settings.layout.left_padding_px}px;
  --vcast-right-padding: ${settings.layout.right_padding_px}px;
  --vcast-block-max-width: ${settings.layout.block_max_width_px}px;
  --vcast-block-max-height: ${settings.layout.block_max_height_px}px;
  --vcast-grid-gap: ${settings.grid.gap_px}px;
  --vcast-card-min: ${settings.grid.card_min_px}px;
  --vcast-card-max: ${settings.grid.card_max_px}px;
  --vcast-card-padding-y: ${settings.card_outer.padding_y_px}px;
  --vcast-card-padding-x: ${settings.card_outer.padding_x_px}px;
  --vcast-card-radius: ${settings.card_outer.radius_px}px;
  --vcast-card-bg: ${settings.card_outer.bg_rgba};
  --vcast-card-border: ${settings.card_outer.border_rgba};
  --vcast-card-shadow: ${shadow};
  --vcast-inner-gap: ${settings.card_inner.inner_gap_px}px;
  --vcast-content-align: ${contentAlign};
  --vcast-name-text-align: ${textAlign};
  --vcast-name-max: ${settings.card_inner.name_max_em}em;
  --vcast-avatar-size: ${settings.avatar.size_px}px;
  --vcast-avatar-radius: ${settings.avatar.radius_px}px;
  --vcast-speaking-bounce: ${settings.speaking.bounce_px}px;
  --vcast-speaking-scale: ${speakingScale};
  --vcast-speaking-ring: ${ringSize}px;
  --vcast-speaking-ring-color: ${settings.speaking.ring_color_hex};
  --vcast-speaking-glow: ${glow}px;
  --vcast-speaking-animation: ${speakingAnimation};
  --vcast-name-font: ${settings.name.font_px}px;
  --vcast-name-bg: ${settings.name.bg_rgba};
  --vcast-name-color: ${settings.name.color_hex};
  --vcast-name-radius: ${settings.name.radius_px}px;
  --vcast-name-padding-y: ${settings.name.padding_y_px}px;
  --vcast-name-padding-x: ${settings.name.padding_x_px}px;
  --vcast-mute-opacity: ${muteOpacity};
  --vcast-mute-filter: ${muteFilter};
}

ul.voice_states {
  position: absolute;
  top: var(--vcast-top-offset);
  left: var(--vcast-left-padding);
  right: var(--vcast-right-padding);
  margin: 0 auto;
  padding: 0;
  max-width: var(--vcast-block-max-width);
  max-height: var(--vcast-block-max-height);
  display: grid;
  gap: var(--vcast-grid-gap);
  justify-content: center;
  align-content: start;
  grid-template-columns: repeat(auto-fit, minmax(var(--vcast-card-min), var(--vcast-card-max)));
  list-style: none;
  box-sizing: border-box;
}

ul.voice_states,
ul.voice_states * {
  box-sizing: border-box;
}

li.voice_state {
  display: flex;
  align-items: center;
  justify-content: var(--vcast-content-align);
  gap: var(--vcast-inner-gap);
  padding: var(--vcast-card-padding-y) var(--vcast-card-padding-x);
  border-radius: var(--vcast-card-radius);
  background: var(--vcast-card-bg);
  border: 1px solid var(--vcast-card-border);
  box-shadow: var(--vcast-card-shadow);
  overflow: hidden !important;
  position: relative;
  min-height: calc(var(--vcast-avatar-size) + var(--vcast-card-padding-y) * 2);
  clip-path: inset(0 round var(--vcast-card-radius));
  box-sizing: border-box;
}

img.voice_avatar {
  width: var(--vcast-avatar-size);
  height: var(--vcast-avatar-size);
  border-radius: var(--vcast-avatar-radius);
  object-fit: cover;
  flex-shrink: 0;
  transform: none;
  transform-origin: center;
  box-sizing: border-box;
}

div.voice_username,
div[class^="Voice_username__"],
div[class*="Voice_username__"] {
  display: flex;
  align-items: center;
  max-width: var(--vcast-name-max);
  min-width: 0;
  box-sizing: border-box;
  flex: 0 1 auto !important;
  width: auto !important;
  font-size: var(--vcast-name-font) !important;
}

span[class^="Voice_name__"],
span[class*="Voice_name__"] {
  font-size: var(--vcast-name-font) !important;
  color: var(--vcast-name-color) !important;
  background: var(--vcast-name-bg) !important;
  border-radius: var(--vcast-name-radius) !important;
  padding: var(--vcast-name-padding-y) var(--vcast-name-padding-x) !important;
  font-family: "Hiragino Sans", "BIZ UDPGothic", "Yu Gothic", "Meiryo", sans-serif;
  text-align: var(--vcast-name-text-align);
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
}

li.voice_state.wrapper_speaking img.voice_avatar,
li.voice_state.wrapper_speaking [class^="Voice_avatarSpeaking__"],
li.voice_state.wrapper_speaking [class*="Voice_avatarSpeaking__"] {
  animation: var(--vcast-speaking-animation) !important;
  transform: scale(var(--vcast-speaking-scale));
  box-shadow: 0 0 0 var(--vcast-speaking-ring) var(--vcast-speaking-ring-color),
    0 0 var(--vcast-speaking-glow) var(--vcast-speaking-ring-color);
}

li.voice_state.wrapper_speaking {
  animation: none !important;
  transform: none !important;
}

li.voice_state.self_mute img.voice_avatar {
  opacity: var(--vcast-mute-opacity);
  filter: var(--vcast-mute-filter);
}

@keyframes vcast-bounce {
  0% {
    transform: translateY(0) scale(var(--vcast-speaking-scale));
  }
  50% {
    transform: translateY(calc(var(--vcast-speaking-bounce) * -1)) scale(var(--vcast-speaking-scale));
  }
  100% {
    transform: translateY(0) scale(var(--vcast-speaking-scale));
  }
}
`.trim()
  }

  shadowValue(preset) {
    switch (preset) {
      case "strong":
        return "0 16px 30px rgba(7, 12, 18, 0.6)"
      case "none":
        return "none"
      default:
        return "0 12px 24px rgba(7, 12, 18, 0.35)"
    }
  }

  alignValue(value) {
    switch (value) {
      case "right":
        return "flex-end"
      case "center":
        return "center"
      default:
        return "flex-start"
    }
  }

  renderPreview(settings, css) {
    const stage = this.previewStageTarget
    stage.innerHTML = ""

    const styleTag = document.createElement("style")
    styleTag.textContent = css
    stage.appendChild(styleTag)

    const list = document.createElement("ul")
    list.className = "voice_states"

    const colors = ["#31d6c2", "#5bd0ff", "#f59e0b", "#ff7a7a", "#22c55e", "#0ea5e9"]
    const count = settings.preview.dummy_count
    const speakingCount = settings.preview.speaking_count
    const muteCount = settings.preview.mute_count
    const speakingIndices = new Set()
    const muteIndices = new Set()

    for (let i = 0; i < speakingCount; i += 1) {
      speakingIndices.add(i)
    }

    for (let i = count - 1; i >= 0 && muteIndices.size < muteCount; i -= 1) {
      if (!speakingIndices.has(i)) {
        muteIndices.add(i)
      }
    }

    for (let i = count - 1; i >= 0 && muteIndices.size < muteCount; i -= 1) {
      muteIndices.add(i)
    }

    for (let i = 0; i < count; i += 1) {
      const item = document.createElement("li")
      item.className = "voice_state"
      if (speakingIndices.has(i)) {
        item.classList.add("wrapper_speaking")
      }
      if (muteIndices.has(i)) {
        item.classList.add("self_mute")
      }

      const avatar = document.createElement("img")
      avatar.className = "voice_avatar"
      if (speakingIndices.has(i)) {
        avatar.classList.add("Voice_avatarSpeaking__TALd9")
      }
      avatar.alt = "dummy avatar"
      avatar.src = this.avatarDataUrl(colors[i % colors.length], i)

      const nameWrap = document.createElement("div")
      nameWrap.className = "voice_username"

      const name = document.createElement("span")
      name.className = "Voice_name__TALd9"
      name.textContent = `User ${i + 1}`

      nameWrap.appendChild(name)
      item.appendChild(avatar)
      item.appendChild(nameWrap)
      list.appendChild(item)
    }

    stage.appendChild(list)
    this.updateStageScale()
  }

  avatarDataUrl(color, index) {
    const initials = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const text = initials[index % initials.length]
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96">
  <rect width="96" height="96" rx="24" fill="${color}"/>
  <text x="50%" y="58%" text-anchor="middle" font-size="36" fill="#0b0f14" font-family="sans-serif">${text}</text>
</svg>`
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
  }

  updateStageScale() {
    if (!this.hasPreviewCanvasTarget || !this.hasPreviewStageTarget) {
      return
    }
    if (this.pendingScale) {
      return
    }
    this.pendingScale = true
    requestAnimationFrame(() => {
      const canvas = this.previewCanvasTarget
      const stage = this.previewStageTarget
      const rect = canvas.getBoundingClientRect()
      const width = rect.width || canvas.clientWidth
      const height = rect.height || canvas.clientHeight
      if (!width || !height) {
        this.pendingScale = false
        return
      }
      const scale = Math.min(width / 1920, height / 1080)
      const clampedScale = Math.max(scale, 0.01)
      const offsetX = (width - 1920 * clampedScale) / 2
      const offsetY = (height - 1080 * clampedScale) / 2
      stage.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${clampedScale})`
      this.pendingScale = false
    })
  }
}
