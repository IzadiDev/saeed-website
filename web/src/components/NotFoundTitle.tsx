"use client";

import { useEffect } from "react";

/**
 * The not-found metadata export sets the title of the server response, so crawlers and
 * previews see "صفحه پیدا نشد | …". On hydration Next re-resolves metadata for the
 * current route, finds no page metadata, and restores the layout default — this puts the
 * 404 label back. (A <title> rendered in the tree does not work: React adds a second one
 * and Next removes its own, leaving an empty tab title.)
 */
export function NotFoundTitle({ text }: { text: string }) {
  useEffect(() => {
    document.title = text;
  }, [text]);
  return null;
}
