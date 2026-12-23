import type { Locale } from "@/lib/locale-path";

const EN = {
  title: "Before you send",
  lead: "Send the wave in good faith. The video must not contain:",
  items: [
    "Human voice. A video with human voice is published muted. It is not refused for voice.",
    "A claim that the wave was at one place when it was at another.",
    "A wave that was not ridden in this season.",
    "Two or more waves in the same submission.",
    "Another surfer.",
    "AI treatment of the image.",
  ],
  penalty: "Trying to circumvent the rules can lead to a penalty, including a ban.",
};

const PT = {
  title: "Antes de enviar",
  lead: "Envie a onda de boa-fé. O vídeo não pode conter:",
  items: [
    "Voz humana. Um vídeo com voz humana é publicado mudo. Ele não é recusado por causa da voz.",
    "Dizer que a onda foi num lugar quando foi em outro.",
    "Uma onda que não foi surfada nesta temporada.",
    "Duas ou mais ondas no mesmo envio.",
    "Outro surfista.",
    "Tratamento da imagem por IA.",
  ],
  penalty: "Tentar contornar as regras pode levar a uma penalidade, inclusive a um banimento.",
};

export function SubmissionWarning({ locale }: { locale: Locale }) {
  const text = locale === "pt" ? PT : EN;
  return (
    <aside
      data-testid="submission-warning"
      className="border border-line bg-white px-4 py-4 text-sm leading-relaxed text-ink/80"
    >
      <h2 className="font-serif text-xl text-ink">{text.title}</h2>
      <p className="mt-2">{text.lead}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {text.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="mt-3">{text.penalty}</p>
    </aside>
  );
}
