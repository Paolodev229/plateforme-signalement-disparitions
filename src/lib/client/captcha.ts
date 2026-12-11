/**
 * CAPTCHA Cloudflare Turnstile, demandé par Supabase Auth avant d'envoyer un code
 * (protection contre l'envoi de codes en masse). Actif seulement si
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY est défini ; le script n'est chargé qu'au moment
 * de demander un code, jamais sur les pages publiques.
 */
type Turnstile = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

const CLE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
export const captchaActif = !!CLE;

let chargement: Promise<Turnstile> | null = null;
function charger(): Promise<Turnstile> {
  return (chargement ??= new Promise((ok, echec) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => ok((window as unknown as { turnstile: Turnstile }).turnstile);
    s.onerror = () => ((chargement = null), echec(new TypeError("fetch captcha")));
    document.head.append(s);
  }));
}

/** Jeton à passer à Supabase (undefined si le CAPTCHA n'est pas configuré). */
export async function jetonCaptcha(): Promise<string | undefined> {
  if (!CLE) return undefined;
  const turnstile = await charger();
  // Le plus souvent invisible ; une case à cocher n'apparaît qu'en cas de doute.
  const boite = document.createElement("div");
  boite.className = "fixed inset-x-0 bottom-4 z-50 flex justify-center";
  document.body.append(boite);
  try {
    return await new Promise<string>((ok, echec) => {
      const id = turnstile.render(boite, {
        sitekey: CLE,
        language: document.documentElement.lang || "fr",
        appearance: "interaction-only",
        callback: (jeton: string) => (turnstile.remove(id), ok(jeton)),
        "error-callback": () => (turnstile.remove(id), echec(new Error("captcha"))),
        "timeout-callback": () => (turnstile.remove(id), echec(new Error("captcha"))),
      });
    });
  } finally {
    boite.remove();
  }
}
