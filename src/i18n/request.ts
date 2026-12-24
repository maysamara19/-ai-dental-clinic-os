import { DEFAULT_LOCALE, LOCALES, type AppLocale } from './config';
import ar from './messages/ar.json';
import fr from './messages/fr.json';
import en from './messages/en.json';

export type MessagesDictionary = typeof en;

const MESSAGES: Record<AppLocale, MessagesDictionary> = { ar, fr, en };

export function isAppLocale(value: string): value is AppLocale {
  return (LOCALES as readonly string[]).includes(value);
}

export function resolveLocale(value?: string | null): AppLocale {
  if (value && isAppLocale(value)) return value;
  return DEFAULT_LOCALE;
}

export function getMessages(locale: AppLocale): MessagesDictionary {
  return MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE];
}

export function t(dict: MessagesDictionary, dottedKey: string): string {
  const parts = dottedKey.split('.');
  let cur: unknown = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return dottedKey;
    }
  }
  return typeof cur === 'string' ? cur : dottedKey;
}
