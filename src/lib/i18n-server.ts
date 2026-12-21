import "server-only";
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, parseAcceptLanguage, pickLang, type Lang } from "./i18n";

/** The language for this request: the saved cookie, else the browser's Accept-Language, else "en". */
export async function langFromRequest(): Promise<Lang> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const saved = cookieStore.get(LANG_COOKIE)?.value ?? null;
  return pickLang(saved, parseAcceptLanguage(headerList.get("accept-language")));
}
