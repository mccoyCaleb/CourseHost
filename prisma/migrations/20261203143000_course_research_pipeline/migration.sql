ALTER TABLE "Course" ADD COLUMN "researchStatus" TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE "Course" ADD COLUMN "researchStage" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Course" ADD COLUMN "researchProgress" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Course" ADD COLUMN "researchError" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Course" ADD COLUMN "researchSourceCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Course" ADD COLUMN "writingProgress" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "CourseLesson" ADD COLUMN "researchQueries" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "CourseLesson" ADD COLUMN "generationStatus" TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE "CourseLesson" ADD COLUMN "generationError" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CourseLesson" ADD COLUMN "lessonWordCount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "CourseSource" ADD COLUMN "sourceType" TEXT NOT NULL DEFAULT 'reference';
ALTER TABLE "CourseSource" ADD COLUMN "domain" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CourseSource" ADD COLUMN "reliabilityNote" TEXT NOT NULL DEFAULT '';

CREATE TABLE "CourseResearchSource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "domain" TEXT NOT NULL DEFAULT '',
    "excerpt" TEXT NOT NULL DEFAULT '',
    "sourceType" TEXT NOT NULL DEFAULT 'reference',
    "reliabilityNote" TEXT NOT NULL DEFAULT '',
    "researchQuery" TEXT NOT NULL DEFAULT '',
    "lessonSlug" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "courseId" TEXT NOT NULL,
    "lessonId" TEXT,
    CONSTRAINT "CourseResearchSource_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CourseResearchSource_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "CourseLesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CourseResearchSource_courseId_url_lessonSlug_key" ON "CourseResearchSource"("courseId", "url", "lessonSlug");
CREATE INDEX "CourseResearchSource_courseId_lessonSlug_idx" ON "CourseResearchSource"("courseId", "lessonSlug");
