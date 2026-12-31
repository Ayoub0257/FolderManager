import { en } from './en'
import { fr } from './fr'

export type Language = 'en' | 'fr'
const preference = 'coursefold-language'

function preferredLanguage(): Language {
  try {
    const saved = localStorage.getItem(preference)
    if (saved === 'en' || saved === 'fr') return saved
  } catch {
    // The browser language also works when storage is disabled.
  }
  return navigator.language.split('-')[0] === 'fr' ? 'fr' : 'en'
}

// Both React components and the file helpers use the active dictionary.
// The root re-renders on a language change without remounting the workspace.
export let t: typeof en
function activate(language: Language) {
  t = language === 'fr' ? fr : en
  document.documentElement.lang = language
  document.title = t.title
  return language
}
export let language = activate(preferredLanguage())
export function changeLanguage(next: Language) {
  language = activate(next)
  try {
    localStorage.setItem(preference, next)
  } catch {
    // The chosen language still applies to this tab.
  }
  return language
}

export function sizeLabel(bytes: number) {
  const power = Math.max(0, Math.min(4, Math.floor(Math.log(bytes || 1) / Math.log(1024))))
  const value = Number((bytes / 1024 ** power).toFixed(1))
  return value.toLocaleString(language) + ' ' + t.units[power]
}
