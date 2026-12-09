/**
 * Enregistrement d'un message vocal (description de la personne, circonstances).
 * Format choisi selon le téléphone : Opus (Android, la plupart des navigateurs)
 * ou AAC/MP4 (iPhone). Débit bas : environ 180 Ko pour 1 minute.
 * Chargé seulement quand la personne choisit le message vocal (import dynamique).
 */
const FORMATS = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];
const DEBIT = 24_000;

export type ErreurMicro = "refuse" | "indisponible";

export type Enregistrement = {
  arreter: () => Promise<Blob>;
  annuler: () => void;
};

export function enregistrementPossible() {
  return typeof window !== "undefined" && "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia;
}

export async function demarrerEnregistrement(): Promise<Enregistrement> {
  if (!enregistrementPossible()) throw "indisponible" satisfies ErreurMicro;
  let flux: MediaStream;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    const nom = (e as DOMException)?.name;
    throw (nom === "NotAllowedError" || nom === "SecurityError" ? "refuse" : "indisponible") satisfies ErreurMicro;
  }

  const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
  const enregistreur = new MediaRecorder(flux, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: DEBIT });
  const morceaux: Blob[] = [];
  enregistreur.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const couper = () => flux.getTracks().forEach((piste) => piste.stop());
  enregistreur.start(1000);

  return {
    arreter: () =>
      new Promise<Blob>((resoudre) => {
        enregistreur.onstop = () => {
          couper();
          // Type sans paramètres (« audio/webm ») : c'est ce qu'accepte le stockage.
          const type = (enregistreur.mimeType || mimeType || "audio/webm").split(";")[0];
          resoudre(new Blob(morceaux, { type }));
        };
        if (enregistreur.state === "inactive") enregistreur.onstop(new Event("stop"));
        else enregistreur.stop();
      }),
    annuler: () => {
      enregistreur.onstop = null;
      if (enregistreur.state !== "inactive") enregistreur.stop();
      couper();
    },
  };
}
