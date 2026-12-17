import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createFallbackCourseLessonDesign,
  readCourseLessonDesign,
  validateCourseLessonDesign,
} from "../src/lib/course-design";

test("course designer output is validated against available lesson sections", () => {
  const design = {
    palette: "coral",
    hook: "What changes when the data you trust tells a surprising story?",
    sectionLayouts: ["story", "concept", "spotlight", "challenge", "reflection"],
    reflection: "Which idea here could change how you interpret information this week?",
  };

  assert.deepEqual(validateCourseLessonDesign(design, 5), design);
  assert.throws(() => validateCourseLessonDesign({ ...design, sectionLayouts: ["story"] }, 5), /mismatched/);
  assert.throws(() => validateCourseLessonDesign({ ...design, palette: "unknown" }, 5), /incomplete/);
});

test("fallback course design stays complete and deterministic when generation fails", () => {
  const first = createFallbackCourseLessonDesign("Understanding Sampling", 6);

  assert.deepEqual(first, createFallbackCourseLessonDesign("Understanding Sampling", 6));
  assert.equal(first.sectionLayouts.length, 6);
  assert.match(first.hook, /choice that matters/i);
  assert.match(first.reflection, /Understanding Sampling/);
  assert.deepEqual(readCourseLessonDesign("not stored JSON", "Understanding Sampling", 6), first);
});
