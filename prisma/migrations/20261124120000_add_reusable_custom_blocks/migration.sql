ALTER TABLE "PageSection" ADD COLUMN "customJs" TEXT NOT NULL DEFAULT '';

CREATE TABLE "CustomBlock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "css" TEXT NOT NULL,
    "js" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "CustomBlock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CustomBlock_userId_name_key" ON "CustomBlock"("userId", "name");
CREATE INDEX "CustomBlock_userId_updatedAt_idx" ON "CustomBlock"("userId", "updatedAt");
