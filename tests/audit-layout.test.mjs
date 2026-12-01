import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const source = (file) => readFileSync(new URL(`../src/components/ui/${file}.tsx`, import.meta.url), "utf8");
const style = (text, name) => text.match(new RegExp(`\\b${name}:\\s*"([^"]+)"`))?.[1] ?? "";

test("feed card wraps media when the column cannot accommodate both items", () => {
  const text = source("feed/PostCard");
  assert.match(style(text, "media"), /\bflex-wrap\b/);
  assert.match(style(text, "bigImage"), /\bmd:min-w-\[180px\]/);
});

test("nested reply form gives its textarea a full row on narrow screens", () => {
  const text = source("post-detail/CommentsVirtualList");
  assert.match(style(text, "replyInputWrap"), /\bflex-col\b/);
  assert.match(style(text, "replyInput"), /\bw-full\b/);
  assert.match(style(text, "commentActionsNested"), /\bflex-wrap\b/);
});

test("post detail breaks long unspaced title and description", () => {
  const text = source("post-detail/PostDetailArticle");
  assert.match(style(text, "title"), /\bbreak-words\b/);
  assert.match(style(text, "text"), /\bbreak-words\b/);
});
