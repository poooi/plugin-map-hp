import i18next, { type i18n as I18nInstance } from 'i18next'

import enUS from '../i18n/en-US.json'
import jaJP from '../i18n/ja-JP.json'
import koKR from '../i18n/ko-KR.json'
import zhCN from '../i18n/zh-CN.json'
import zhTW from '../i18n/zh-TW.json'

export const LANGUAGES = ['en-US', 'ja-JP', 'ko-KR', 'zh-CN', 'zh-TW'] as const

export type Language = (typeof LANGUAGES)[number]

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)

// Matches poi's i18n/others/*.json rank translations.
const othersByLang: Record<Language, Record<string, string>> = {
  'en-US': { 丁: 'D', 丙: 'C', 乙: 'B', 甲: 'A' },
  'ja-JP': { 丁: '丁', 丙: '丙', 乙: '乙', 甲: '甲' },
  'ko-KR': { 丁: '정', 丙: '병', 乙: '을', 甲: '갑' },
  'zh-CN': { 丁: '丁', 丙: '丙', 乙: '乙', 甲: '甲' },
  'zh-TW': { 丁: '丁', 丙: '丙', 乙: '乙', 甲: '甲' },
}

const resources = {
  'en-US': { 'poi-plugin-map-hp': enUS, others: othersByLang['en-US'] },
  'ja-JP': { 'poi-plugin-map-hp': jaJP, others: othersByLang['ja-JP'] },
  'ko-KR': { 'poi-plugin-map-hp': koKR, others: othersByLang['ko-KR'] },
  'zh-CN': { 'poi-plugin-map-hp': zhCN, others: othersByLang['zh-CN'] },
  'zh-TW': { 'poi-plugin-map-hp': zhTW, others: othersByLang['zh-TW'] },
}

export const i18n: I18nInstance = i18next.createInstance()

i18n.init({
  defaultNS: 'poi-plugin-map-hp',
  fallbackLng: 'en-US',
  initAsync: false,
  interpolation: { escapeValue: false },
  lng: 'en-US',
  ns: ['poi-plugin-map-hp', 'others'],
  resources,
})

export const setLanguage = (language: Language) => {
  if (i18n.language !== language) {
    void i18n.changeLanguage(language)
  }
}

// Reproduces poi's host key normalization (`escapeI18nKey` in views/utils/tools.ts).
export const escapeI18nKey = (key: string): string =>
  key.replace(/\.\W/g, '').replace(/\.$/, '').replace(/:\s/g, '').replace(/:$/, '')

export default i18n
