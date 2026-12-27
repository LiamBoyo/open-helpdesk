/**
 * Texts of the Soverix additions.
 *
 * Kept apart from ./dictionaries: those are complete in 25 languages by type, and
 * every key added there would conflict with upstream. English is the fallback here.
 */
const en = {
  language: "Language",
  sourceCode: "Source code",
  notTranslated: "This article isn't available in English yet, so you're reading the original.",
  dashboard: "Dashboard",
  dashboardSubtitle: "Your workspace at a glance — last 30 days.",
  quickAccess: "Quick access",
  textsLink: "Texts & translations",
  textsTitle: "Category texts & translations",
  textsSubtitle: "What customers read on the help center home page, in every language.",
  welcomeTitle: "Welcome text",
  welcomeHint: "The first sentence becomes the heading, the rest goes below it. Leave empty for the default.",
  welcomeBase: "Edit the original under Settings > Customer portal.",
  name: "Name",
  description: "Description",
  icon: "Icon (one character)",
  position: "Order (lowest first)",
  translationHint: "Leave the name empty to show the original.",
  save: "Save",
  saved: "Saved.",
  noCategories: "Create a category first.",
  original: "Original",
  back: "Back to the knowledge base",
  statusNone: "Not translated",
  statusDraft: "Draft",
  statusPublished: "Published",
  statusChanges: "Unpublished changes",
  statusOutdated: "Original changed since",
  publish: "Publish",
  saveDraft: "Save draft",
  remove: "Delete translation",
  copyOriginal: "Start from the original text",
  titleMissing: "Enter a title and a text before saving.",
  baseDraft: "The original isn't published yet, so customers won't see this translation either.",
};

export type SoverixTextKey = keyof typeof en;

const hu: Record<SoverixTextKey, string> = {
  language: "Nyelv",
  sourceCode: "Forráskód",
  notTranslated: "Ez a cikk magyarul még nem érhető el, ezért az eredeti változatot látod.",
  dashboard: "Áttekintés",
  dashboardSubtitle: "A munkaterület az elmúlt 30 napban.",
  quickAccess: "Gyors elérés",
  textsLink: "Szövegek és fordítások",
  textsTitle: "Kategóriák szövegei és fordításai",
  textsSubtitle: "Amit az ügyfelek a súgó kezdőlapján olvasnak, minden nyelven.",
  welcomeTitle: "Üdvözlőszöveg",
  welcomeHint: "Az első mondat lesz a címsor, a többi alá kerül. Üresen hagyva az alapszöveg látszik.",
  welcomeBase: "Az eredetit a Beállítások > Ügyfélportál oldalon szerkesztheted.",
  name: "Név",
  description: "Leírás",
  icon: "Ikon (egy karakter)",
  position: "Sorrend (a legkisebb az első)",
  translationHint: "Ha a név üres, az eredeti látszik.",
  save: "Mentés",
  saved: "Elmentve.",
  noCategories: "Előbb hozz létre egy kategóriát.",
  original: "Eredeti",
  back: "Vissza a tudásbázishoz",
  statusNone: "Nincs lefordítva",
  statusDraft: "Piszkozat",
  statusPublished: "Közzétéve",
  statusChanges: "Közzé nem tett módosítások",
  statusOutdated: "Az eredeti azóta változott",
  publish: "Közzététel",
  saveDraft: "Mentés piszkozatként",
  remove: "Fordítás törlése",
  copyOriginal: "Kiindulás az eredeti szövegből",
  titleMissing: "Mentés előtt adj meg címet és szöveget.",
  baseDraft: "Az eredeti még nincs közzétéve, ezért az ügyfelek ezt a fordítást sem látják.",
};

export function soverixText(locale: string, key: SoverixTextKey): string {
  return (locale === "hu" ? hu : en)[key];
}
