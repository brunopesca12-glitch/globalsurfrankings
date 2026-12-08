import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/catalogue";
import { judgeTheme, type WaveObservation } from "@/lib/modality";

// Plano v2 item 7 (Bruno t623u via Kai 18:48): the right modality in every title, proved title by title.
// A sure reading (confidence 0.9) of the wrong setting, size or stance is refused in each of the seven titles.
// Left/right stays off: no title declares a direction (Kai 08/12 15:37).

function seen(partial: Partial<WaveObservation>): WaveObservation {
  return {
    setting: "ocean",
    stance: "unknown",
    tube: "yes",
    aerial: "yes",
    size: "medium",
    paddleIn: "yes",
    confidence: 0.9,
    stillRiding: "no",
    direction: "unknown",
    ...partial,
  };
}

describe("modality, title by title", () => {
  it("covers the seven Season One titles and no title asks for a direction", () => {
    expect(THEMES).toHaveLength(7);
    for (const theme of THEMES) expect(theme.criteria.direction).toBeUndefined();
  });

  for (const theme of THEMES) {
    it(`${theme.slug}: a wave of the wrong setting is refused`, () => {
      const wrong = theme.criteria.setting === "pool" ? "ocean" : "pool";
      expect(judgeTheme(theme, seen({ setting: wrong })).outcome).toBe("refused");
    });

    if (theme.criteria.stance) {
      const other = theme.criteria.stance === "frontside" ? "backside" : "frontside";
      it(`${theme.slug}: a ${other} ride is refused`, () => {
        expect(judgeTheme(theme, seen({ stance: other })).outcome).toBe("refused");
      });
      it(`${theme.slug}: a ${theme.criteria.stance} ride is not refused for stance`, () => {
        expect(judgeTheme(theme, seen({ stance: theme.criteria.stance })).outcome).not.toBe("refused");
      });
    }
    if (theme.criteria.minSize) {
      it(`${theme.slug}: a small wave is refused`, () => {
        expect(judgeTheme(theme, seen({ size: "small" })).outcome).toBe("refused");
      });
    }
    if (theme.criteria.maxSize) {
      it(`${theme.slug}: a big wave is refused`, () => {
        expect(judgeTheme(theme, seen({ size: "large" })).outcome).toBe("refused");
      });
    }
    it(`${theme.slug}: below 0.8 nothing is refused on setting (the desk looks)`, () => {
      const wrong = theme.criteria.setting === "pool" ? "ocean" : "pool";
      expect(judgeTheme(theme, seen({ setting: wrong, confidence: 0.6 })).outcome).not.toBe("refused");
    });
  }
});

describe("scene change (Plano v2 item 5)", () => {
  it("sends a scene-change reading to the desk and never refuses it", async () => {
    const { SCENE_CHANGE_DESK_ONLY, MAYBE_SCENE_CHANGE_NOTE } = await import("@/lib/modality");
    expect(SCENE_CHANGE_DESK_ONLY).toBe(true);
    for (const theme of THEMES) {
      const decision = judgeTheme(theme, seen({ setting: theme.criteria.setting, sceneChange: "yes", confidence: 1 }));
      expect(decision).toEqual({ outcome: "uncertain", note: MAYBE_SCENE_CHANGE_NOTE });
    }
  });

  it("reads sceneChange from the vision reply", async () => {
    const { parseObservation } = await import("@/lib/vision");
    expect(parseObservation('{"setting":"ocean","sceneChange":"yes","confidence":0.9}')?.sceneChange).toBe("yes");
    expect(parseObservation('{"setting":"ocean","confidence":0.9}')?.sceneChange).toBe("unknown");
  });
});
