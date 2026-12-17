import assert from "node:assert/strict";
import { test } from "node:test";
import {
  combineCourseSources,
  countCourseTeachingWords,
  getUnfinishedCourseLessonIndexes,
  isTrustedCourseDomain,
  parseTrustedSearchResults,
  startBoundedCourseResearch,
} from "../src/lib/course-research";

test("trusted-source filtering accepts approved institutions and exact docs hosts", () => {
  assert.equal(isTrustedCourseDomain("library.example.edu"), true);
  assert.equal(isTrustedCourseDomain("agency.example.gov"), true);
  assert.equal(isTrustedCourseDomain("learn.microsoft.com"), true);
  assert.equal(isTrustedCourseDomain("evil.edu.attacker.example"), false);
  assert.equal(isTrustedCourseDomain("notdocs.python.org"), false);
});

test("teaching word counts distinguish substantial lessons from short summaries", () => {
  assert.equal(countCourseTeachingWords("concept ".repeat(899)), 899);
  assert.equal(countCourseTeachingWords("concept ".repeat(900)), 900);
});

test("course retries keep ready lessons and select only unfinished lessons", () => {
  assert.deepEqual(
    getUnfinishedCourseLessonIndexes(["ready", "failed", "pending", "ready", "generating"]),
    [1, 2, 4],
  );
  assert.deepEqual(getUnfinishedCourseLessonIndexes(["ready", "ready"]), []);
});

test("trusted web search parsing unwraps Bing redirects and rejects untrusted hosts", () => {
  const trustedUrl = "https://learn.microsoft.com/en-us/training/";
  const encodedTrustedUrl = `a1${Buffer.from(trustedUrl).toString("base64url")}`;
  const html = [
    `<li class="b_algo"><h2><a href="https://www.bing.com/ck/a?u=${encodedTrustedUrl}">Learn <strong>Microsoft</strong></a></h2><p>Official &amp; trusted training guidance.</p></li>`,
    '<li class="b_algo"><h2><a href="https://evil.edu.attacker.example/guide">Fake university</a></h2><p>Untrusted result.</p></li>',
    '<li class="b_algo"><h2><a href="https://attacker@learn.microsoft.com/guide">Misleading trusted URL</a></h2><p>Credential-bearing result.</p></li>',
    '<li class="b_algo"><h2><a href="http://example.gov/guide">Insecure government</a></h2><p>Insecure result.</p></li>',
  ].join("");

  assert.deepEqual(parseTrustedSearchResults(html), [{
    title: "Learn Microsoft",
    url: trustedUrl,
    excerpt: "Official & trusted training guidance.",
    domain: "learn.microsoft.com",
  }]);
  assert.deepEqual(parseTrustedSearchResults(html, 0), []);
});

test("lesson evidence takes priority over duplicated course-wide sources", () => {
  const global = [
    { url: "https://example.edu/shared", title: "Shared general source" },
    { url: "https://example.gov/global", title: "General government source" },
  ];
  const lesson = [
    { url: "https://example.edu/lesson", title: "Lesson-specific evidence" },
    { url: "https://example.edu/shared", title: "Lesson version of shared source" },
  ];

  assert.deepEqual(combineCourseSources(lesson, global), [
    { url: "https://example.edu/lesson", title: "Lesson-specific evidence" },
    { url: "https://example.edu/shared", title: "Lesson version of shared source" },
    { url: "https://example.gov/global", title: "General government source" },
  ]);
  assert.deepEqual(combineCourseSources(lesson, global, 1), [lesson[0]]);
  assert.deepEqual(combineCourseSources(lesson, global, 0), []);
});

test("bounded lesson research runs concurrently without changing roadmap order", async () => {
  let activeWorkers = 0;
  let maximumActiveWorkers = 0;
  const items = ["first", "second", "third", "fourth"];
  const queue = startBoundedCourseResearch(items, 2, async (item, index) => {
    activeWorkers += 1;
    maximumActiveWorkers = Math.max(maximumActiveWorkers, activeWorkers);
    await new Promise((resolve) => setTimeout(resolve, (items.length - index) * 5));
    activeWorkers -= 1;
    return `${index}:${item}`;
  });

  const results = await Promise.all(queue.results);
  await queue.done;

  assert.equal(maximumActiveWorkers, 2);
  assert.deepEqual(results, items.map((item, index) => ({ value: `${index}:${item}` })));
});

test("a failed lesson research task is isolated and does not stop later lessons", async () => {
  const queue = startBoundedCourseResearch([0, 1, 2], 2, async (item) => {
    if (item === 1) throw new Error("search unavailable");
    return item * 2;
  });

  const results = await Promise.all(queue.results);
  await queue.done;

  assert.deepEqual(results.map((result) => "value" in result ? result.value : result.error.message), [0, "search unavailable", 4]);
});
