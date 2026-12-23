import React, { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@rocksoul/ui/components/ui/button";
import { PUBLIC_MESSAGES, type PublicMessageKey } from "./messages";

export type Locale = "id" | "en";
interface LocaleContextValue { locale: Locale; setLocale: (locale: Locale) => void; t: (key: PublicMessageKey) => string }
const LocaleContext = createContext<LocaleContextValue | null>(null);

function initialLocale(): Locale {
  try { return localStorage.getItem("mftl-ui-language") === "en" ? "en" : "id"; } catch { return "id"; }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try { localStorage.setItem("mftl-ui-language", next); } catch {}
    document.documentElement.lang = next;
  };
  const value = useMemo<LocaleContextValue>(() => ({ locale, setLocale, t: (key) => PUBLIC_MESSAGES[locale][key] }), [locale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used inside LocaleProvider.");
  return context;
}

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale();
  return (
    <div className="mftl-language-switcher" role="group" aria-label={t("language")}>
      <Button type="button" variant="ghost" size="xs" lang="id" aria-pressed={locale === "id"} onClick={() => setLocale("id")}>ID</Button>
      <Button type="button" variant="ghost" size="xs" lang="en" aria-pressed={locale === "en"} onClick={() => setLocale("en")}>EN</Button>
    </div>
  );
}
