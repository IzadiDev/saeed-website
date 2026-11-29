"use client";
import { useId } from "react";
import type { ArtSpec } from "@/data/catalog";

/** Widths the image optimizer will answer for: next.config.ts pins imageSizes
 *  up to 384, the rest are Next's own deviceSizes. Nothing wider than the file
 *  itself is offered, so the browser never asks for an upscale. */
const WIDTHS = [128, 256, 384, 640, 750, 828, 1080, 1200];
const opt = (url: string, w: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`;

/** Real photo when available, otherwise a procedural SVG illustration. */
export function ProductArt({ p, sizes = "(max-width: 560px) 45vw, 260px", priority = false }: {
  p: ArtSpec & { img?: string; name?: string; imgW?: number; imgH?: number };
  /** How wide this photo is drawn, so a phone fetches a phone-sized copy. */
  sizes?: string;
  /** The photo is the first thing on screen (product page): fetch it first. */
  priority?: boolean;
}) {
  if (p.img) {
    const widths = p.imgW ? WIDTHS.filter((w) => w <= p.imgW!) : WIDTHS;
    const list = widths.length ? widths : [WIDTHS[WIDTHS.length - 1]];
    return (
      <>
        {/* 32px copy for the blurred backdrop: ~700 bytes instead of the full photo */}
        <span className="ph-fill" aria-hidden="true" style={{ backgroundImage: `url(${opt(p.img, 32)})` }} />
        <img
          src={p.img}
          srcSet={list.map((w) => `${opt(p.img!, w)} ${w}w`).join(", ")}
          sizes={sizes}
          /* the file's own pixels, so the box is reserved before the bytes arrive */
          width={p.imgW}
          height={p.imgH}
          alt={p.name ?? ""}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
        />
      </>
    );
  }
  return <Bottle spec={p} />;
}

export function Bottle({ spec }: { spec: ArtSpec }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [dark, light] = spec.color ?? ["#c9a46c", "#f1dcb4"];
  const cap = spec.cap ?? "#d9b479";
  const label = spec.labelColor ?? "#f7efe6";
  const ink = spec.labelInk ?? "#2a1424";
  const u = (s: string) => `url(#${id}${s})`;

  const drawLabel = ({ x, y, w, h, small }: { x: number; y: number; w: number; h: number; small?: boolean }) => (
    <>
      <rect x={x} y={y} width={w} height={h} rx={4} fill={label} opacity={0.95} />
      <text x={x + w / 2} y={y + h * 0.42} textAnchor="middle" fontFamily="Vazirmatn" fontWeight={900} fontSize={small ? 9 : 11} fill={ink} letterSpacing={1.5}>SUMMER</text>
      <line x1={x + w * 0.3} x2={x + w * 0.7} y1={y + h * 0.55} y2={y + h * 0.55} stroke={ink} strokeWidth={0.6} opacity={0.5} />
      <text x={x + w / 2} y={y + h * 0.8} textAnchor="middle" fontFamily="Vazirmatn" fontWeight={500} fontSize={small ? 7 : 8.5} fill={ink} opacity={0.8}>{spec.short ?? ""}</text>
    </>
  );
  const drawShine = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
    <rect x={x} y={y} width={w} height={h} rx={w / 2} fill={u("s")} opacity={0.7} />
  );

  let body: React.ReactNode = null;
  switch (spec.shape ?? "dropper") {
    case "dropper": {
      const glass = spec.twoPhase;
      body = (
        <>
          <ellipse cx={60} cy={44} rx={15} ry={26} fill="#2b1d22" />
          <ellipse cx={55} cy={36} rx={4} ry={10} fill="#fff" opacity={0.18} />
          <rect x={40} y={66} width={40} height={30} rx={5} fill={u("c")} />
          <rect x={47} y={94} width={26} height={16} fill={glass ? "#ffffff30" : dark} />
          <rect x={26} y={106} width={68} height={128} rx={16} fill={glass ? "#ffffff14" : u("b")} stroke={glass ? "#ffffff55" : "none"} />
          {glass && (
            <>
              <path d="M28 150 h64 v68 a14 14 0 0 1 -14 14 h-36 a14 14 0 0 1 -14 -14z" fill={u("m")} opacity={0.9} />
              <path d="M28 120 h64 v30 h-64z" fill={u("l")} opacity={0.85} />
              <rect x={58} y={96} width={4} height={120} fill="#ffffff55" />
            </>
          )}
          {drawLabel({ x: 34, y: 158, w: 52, h: 46, })}
          {drawShine({ x: 32, y: 112, w: 9, h: 114, })}
        </>
      );
      break;
    }
    case "pump":
      body = (
        <>
          <rect x={40} y={26} width={42} height={14} rx={4} fill={u("c")} />
          <rect x={80} y={30} width={24} height={6} rx={3} fill={u("c")} />
          <rect x={56} y={40} width={10} height={24} fill={u("c")} />
          <rect x={44} y={60} width={34} height={22} rx={5} fill={u("c")} />
          <rect x={22} y={80} width={78} height={154} rx={20} fill={u("b")} />
          {drawLabel({ x: 32, y: 130, w: 58, h: 64, })}
          {drawShine({ x: 30, y: 88, w: 10, h: 138, })}
        </>
      );
      break;
    case "tall":
      body = (
        <>
          <rect x={36} y={26} width={50} height={40} rx={9} fill={u("c")} />
          <rect x={36} y={44} width={50} height={3} fill="#0003" />
          <path d="M30 64 h62 l6 24 v130 a16 16 0 0 1 -16 16 h-42 a16 16 0 0 1 -16 -16 v-130z" fill={u("b")} />
          {drawLabel({ x: 32, y: 126, w: 58, h: 66, })}
          {drawShine({ x: 30, y: 92, w: 10, h: 132, })}
        </>
      );
      break;
    case "jar":
      body = (
        <>
          <rect x={12} y={128} width={96} height={34} rx={10} fill={u("c")} />
          <rect x={12} y={152} width={96} height={3} fill="#0003" />
          <rect x={16} y={160} width={88} height={74} rx={16} fill={u("b")} />
          {drawLabel({ x: 28, y: 172, w: 64, h: 48, })}
          {drawShine({ x: 22, y: 166, w: 9, h: 60, })}
        </>
      );
      break;
    case "tube":
      body = (
        <>
          <rect x={26} y={20} width={70} height={14} rx={2} fill={dark} />
          <path d="M26 34 h70 l-14 156 h-42z" fill={u("b")} />
          <rect x={38} y={188} width={46} height={46} rx={8} fill={u("c")} />
          {drawLabel({ x: 38, y: 80, w: 46, h: 62, small: true, })}
          {drawShine({ x: 34, y: 40, w: 8, h: 140, })}
        </>
      );
      break;
    case "soap":
      body = (
        <>
          <rect x={6} y={166} width={108} height={68} rx={24} fill={u("b")} />
          <rect x={14} y={170} width={92} height={10} rx={5} fill="#fff" opacity={0.12} />
          <text x={60} y={209} textAnchor="middle" fontFamily="Vazirmatn" fontWeight={900} fontSize={15} fill="#fff" opacity={0.22} letterSpacing={2}>SUMMER</text>
        </>
      );
      break;
    case "compact":
      body = (
        <>
          <ellipse cx={60} cy={112} rx={50} ry={62} fill={u("c")} />
          <ellipse cx={60} cy={112} rx={44} ry={55} fill="#1d1519" />
          <ellipse cx={60} cy={112} rx={40} ry={51} fill={u("s")} opacity={0.35} />
          <path d="M34 80 q14 -26 40 -30" stroke="#fff" strokeWidth={3} fill="none" opacity={0.25} strokeLinecap="round" />
          <text x={60} y={116} textAnchor="middle" fontFamily="Vazirmatn" fontWeight={900} fontSize={10} fill="#e2c08d" letterSpacing={2.5}>QUEEN</text>
          <rect x={52} y={168} width={16} height={14} rx={3} fill={u("c")} />
          <ellipse cx={60} cy={214} rx={56} ry={18} fill="#4b3420" />
          <rect x={4} y={194} width={112} height={20} fill={u("c")} />
          <ellipse cx={60} cy={194} rx={56} ry={18} fill={u("c")} />
          <ellipse cx={60} cy={194} rx={46} ry={13} fill={spec.shade} />
          <ellipse cx={60} cy={194} rx={46} ry={13} fill="none" stroke="#0002" strokeWidth={2} />
          <ellipse cx={46} cy={190} rx={16} ry={4} fill="#fff" opacity={0.3} />
        </>
      );
      break;
    case "box":
      body = (
        <>
          <path d="M18 70 l16 -16 h68 v164 l-16 16z" fill={dark} />
          <rect x={18} y={70} width={68} height={164} rx={3} fill={u("b")} />
          {drawLabel({ x: 24, y: 120, w: 56, h: 60, small: true, })}
        </>
      );
      break;
  }

  return (
    <svg viewBox="0 0 120 240" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" x2="1">
          <stop offset="0" stopColor={dark} /><stop offset=".42" stopColor={light} />
          <stop offset=".62" stopColor={light} stopOpacity=".92" /><stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" x2="1">
          <stop offset="0" stopColor="#6b4a26" /><stop offset=".45" stopColor={cap} />
          <stop offset=".55" stopColor="#fff3d6" /><stop offset="1" stopColor="#7a5530" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9c98f" /><stop offset="1" stopColor="#b8894f" />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9cf9f" /><stop offset="1" stopColor="#5d7a49" />
        </linearGradient>
      </defs>
      <ellipse cx={60} cy={236} rx={46} ry={5} fill="#000" opacity={0.45} />
      {body}
    </svg>
  );
}
