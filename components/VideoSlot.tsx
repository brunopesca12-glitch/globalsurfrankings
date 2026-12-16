import { DraftTag } from "@/components/DraftTag";
import { Icon } from "@/components/icons";

/**
 * Reserved 16:9 embed space (Kai 09/12 10:27): the video goes in after Bruno picks the version.
 * Same white design: card #f4f6f6, border #d9dde0, radius 10px.
 */
export function VideoSlot({ title, note, testId, locale }: { title: string; note: string; testId: string; locale: "en" | "pt" }) {
  return (
    <figure data-testid={testId} data-video-slot="placeholder" className="min-w-0">
      <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] p-4 text-center">
        <DraftTag locale={locale} className="absolute left-3 top-3" />
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#0b0d0e] bg-[#c8ff3d] text-[#0b0d0e]">
          <Icon name="video" className="h-6 w-6" />
        </span>
        <span className="font-serif text-[24px] leading-tight text-[#0b0d0e] md:text-[30px]">{title}</span>
        <span className="text-[13px] text-[#59636a]">{note}</span>
      </div>
    </figure>
  );
}
