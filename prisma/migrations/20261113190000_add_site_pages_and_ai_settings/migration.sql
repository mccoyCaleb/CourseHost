-- AlterTable
ALTER TABLE "User" ADD COLUMN "aiProvider" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "User" ADD COLUMN "aiModel" TEXT NOT NULL DEFAULT 'gpt-4o-mini';
ALTER TABLE "User" ADD COLUMN "aiApiKey" TEXT;

-- CreateTable
CREATE TABLE "SitePage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "isHome" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "SitePage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SitePage_projectId_slug_key"
    ON "SitePage"("projectId", "slug");
CREATE INDEX "SitePage_projectId_idx"
    ON "SitePage"("projectId");
