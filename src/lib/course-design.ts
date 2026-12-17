export const courseDesignPalettes = ["violet", "coral", "ocean", "meadow"] as const;
export const courseSectionTreatments = ["story", "concept", "spotlight", "challenge", "reflection"] as const;

export type CourseLessonDesign = {
  palette: typeof courseDesignPalettes[number];
  hook: string;
  sectionLayouts: Array<typeof courseSectionTreatments[number]>;
  reflection: string;
};

export function validateCourseLessonDesign(value: unknown, sectionCount: number): CourseLessonDesign {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The designer returned an invalid lesson design.");
  }
  const design = value as Record<string, unknown>;
  if (
    typeof design.palette !== "string" ||
    !courseDesignPalettes.includes(design.palette as CourseLessonDesign["palette"]) ||
    typeof design.hook !== "string" ||
    design.hook.trim().length < 20 ||
    design.hook.trim().length > 280 ||
    typeof design.reflection !== "string" ||
    design.reflection.trim().length < 15 ||
    design.reflection.trim().length > 280 ||
    !Array.isArray(design.sectionLayouts) ||
    design.sectionLayouts.length !== sectionCount ||
    design.sectionLayouts.some((layout) =>
      typeof layout !== "string" || !courseSectionTreatments.includes(layout as CourseLessonDesign["sectionLayouts"][number]),
    )
  ) {
    throw new Error("The designer returned incomplete or mismatched lesson design details.");
  }
  return {
    palette: design.palette as CourseLessonDesign["palette"],
    hook: design.hook.trim(),
    sectionLayouts: design.sectionLayouts as CourseLessonDesign["sectionLayouts"],
    reflection: design.reflection.trim(),
  };
}

export function createFallbackCourseLessonDesign(title: string, sectionCount: number): CourseLessonDesign {
  const paletteIndex = Array.from(title).reduce((total, character) => total + character.charCodeAt(0), 0) % courseDesignPalettes.length;
  const treatments = courseSectionTreatments;
  return {
    palette: courseDesignPalettes[paletteIndex],
    hook: "Before you dive in, ask yourself: where could understanding this idea change a choice that matters to you?",
    sectionLayouts: Array.from({ length: sectionCount }, (_, index) => treatments[index % treatments.length]),
    reflection: `What is one way you could use "${title.slice(0, 100)}" in a real situation this week?`,
  };
}

export function readCourseLessonDesign(serialized: string, title: string, sectionCount: number): CourseLessonDesign {
  try {
    return validateCourseLessonDesign(JSON.parse(serialized), sectionCount);
  } catch {
    return createFallbackCourseLessonDesign(title, sectionCount);
  }
}
