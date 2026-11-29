"use client";
import { useEffect } from "react";
import { trackFunnel, type ClientStep } from "@/lib/funnelClient";

/** Renders nothing; tells the server this page was actually opened by the shopper. */
export function FunnelView({ step, subject }: { step: ClientStep; subject?: string | number }) {
  useEffect(() => { trackFunnel(step, subject); }, [step, subject]);
  return null;
}
