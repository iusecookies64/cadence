import { useId } from "react";
import { radii } from "@/lib/orbit-layout";

export function polar(degrees: number, radius: number) {
  const angle = (degrees * Math.PI) / 180;
  return { x: +(Math.cos(angle) * radius).toFixed(3), y: +(Math.sin(angle) * radius).toFixed(3) };
}

const sparkle = "M0 -8 Q.7 -.8 6 0 Q.7 .8 0 8 Q-.7 .8 -6 0 Q-.7 -.8 0 -8";
const planets = [
  { angle: -38, orbit: 229, size: 36, color: "#b98145", rings: true },
  { angle: 148, orbit: 166, size: 29, color: "#398c88" },
  { angle: 43, orbit: 105, size: 18, color: "#c45636" },
  { angle: 232, orbit: 229, size: 15, color: "#6475a3" },
  { angle: 72, orbit: 277, size: 24, color: "#687eaa", rings: true },
  { angle: 6, orbit: 166, size: 9, color: "#459882" },
  { angle: 195, orbit: 105, size: 8, color: "#cc9038" },
  { angle: 291, orbit: 166, size: 12, color: "#a0563b" },
  { angle: 118, orbit: 229, size: 10, color: "#a25d54" },
  { angle: 176, orbit: 277, size: 8, color: "#665579" },
];

function Planet({ index, texture }: { index: number; texture: string }) {
  const p = planets[index];
  const uid = useId();
  const { x, y } = polar(p.angle, p.orbit);
  const ring = (
    <g fill="none" stroke={p.color}>
      <ellipse rx="86" ry="17" strokeWidth="7" opacity=".78" />
      <ellipse rx="94" ry="20" strokeWidth="2" />
      <ellipse rx="77" ry="14" strokeWidth="3" />
      <ellipse rx="88" ry="18" stroke="#f8dfaa" strokeWidth="1" />
    </g>
  );
  return (
    <g style={{ animation: `orbit-spin ${p.orbit * 1.35}s linear infinite` }}>
      <defs>
        <radialGradient id={uid} cx=".26" cy=".2" r=".88">
          <stop stopColor="#fff7d8" />
          <stop offset=".38" stopColor={p.color} />
          <stop offset=".64" stopColor={p.color} />
          <stop offset="1" stopColor="#171426" />
        </radialGradient>
        <clipPath id={uid + "-clip"}>
          <circle r="40" />
        </clipPath>
        <clipPath id={uid + "-front"}>
          <rect x="-100" y="0" width="200" height="40" />
        </clipPath>
      </defs>
      <g transform={`translate(${x} ${y}) rotate(${index % 2 ? 19 : -23}) scale(${p.size / 40})`}>
        {p.rings && ring}
        <circle r="40" fill={`url(#${uid})`} stroke={p.color} />
        <g clipPath={`url(#${uid}-clip)`}>
          {Array.from({ length: 26 }, (_, i) => (
            <path
              key={i}
              d={`M-42 ${i * 3 - 39} q40 ${p.rings ? 10 : 4} 84 -1`}
              stroke={i % 3 ? "#ffedb8" : "#151a31"}
              strokeWidth={i % 4 === 0 ? 3 : 1}
              opacity={p.rings ? 0.21 : 0.09}
              fill="none"
            />
          ))}
          <circle
            r="40"
            filter={`url(#${texture})`}
            opacity=".45"
            style={{ mixBlendMode: "overlay" }}
          />
          <path d="M-37 14 A40 40 0 0 0 36 -17 Q27 28 -37 14" fill="#15142d" opacity=".32" />
        </g>
        {p.rings && <g clipPath={`url(#${uid}-front)`}>{ring}</g>}
        {index === 1 && (
          <>
            <circle r="64" stroke="var(--brass)" opacity=".55" fill="none" />
            <circle cy="-64" r="7" fill="#b88340" />
          </>
        )}
      </g>
    </g>
  );
}

export function SkyPlate({
  decorative = false,
  fixed = 0,
}: {
  decorative?: boolean;
  fixed?: number;
}) {
  const uid = useId();
  const texture = uid + "grain";
  return (
    <svg
      viewBox="-310 -310 620 620"
      aria-hidden="true"
      className="sky-plate pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <defs>
        <filter id={texture}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".63"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <radialGradient id={uid + "sun"} cx=".35" cy=".32" r=".72">
          <stop stopColor="#fffbd9" />
          <stop offset=".45" stopColor="#ffe191" />
          <stop offset=".82" stopColor="#f2ac3e" />
          <stop offset="1" stopColor="#d48226" />
        </radialGradient>
        <radialGradient id={uid + "light"}>
          <stop stopColor="#ffc74c" stopOpacity=".9" />
          <stop offset=".45" stopColor="#f5ad3e" stopOpacity=".3" />
          <stop offset="1" stopColor="#e7a233" stopOpacity="0" />
        </radialGradient>
        <clipPath id={uid + "disk"}>
          <circle r="38" />
        </clipPath>
      </defs>
      {!decorative && (
        <g>
          <defs>
            <radialGradient id={uid + "sky"} cx=".5" cy=".48" r=".55">
              <stop stopColor="#344875" />
              <stop offset=".28" stopColor="#112850" />
              <stop offset=".71" stopColor="#0d2344" />
              <stop offset=".9" stopColor="#050f2a" />
              <stop offset="1" stopColor="#061328" />
            </radialGradient>
            <linearGradient id={uid + "rim"} x2=".7" y2="1">
              {[
                "#815025",
                "#eda94c",
                "#fff1a7",
                "#a85e26",
                "#643012",
                "#f6bb62",
                "#ffeda2",
                "#98501f",
              ].map((color, i) => (
                <stop key={color} offset={i / 7} stopColor={color} />
              ))}
            </linearGradient>
          </defs>
          <circle r="295" fill={`url(#${uid}sky)`} />
          <circle r="294" fill="none" stroke={`url(#${uid}rim)`} strokeWidth="9" />
          <circle r="292" fill="none" stroke="#351a0c" strokeWidth="1.4" />
          <circle r="263" fill="none" stroke={`url(#${uid}rim)`} strokeWidth="3" />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 45 + 22.5})`}>
              <path
                d="M-11 -293 0 -280 11 -293 0 -306Z"
                fill="#142441"
                stroke="#d9a559"
                strokeWidth="1.6"
              />
              <path d="M-5 -293 0 -286 5 -293 0 -300Z" fill="#ffdb8b" />
            </g>
          ))}
        </g>
      )}
      <g fill="none" stroke="var(--brass)" strokeWidth=".85">
        {[0, 30, 60, 90, 120, 150].map((angle) => (
          <path
            key={angle}
            d="M-315 0 H315"
            strokeDasharray={angle % 90 ? "2 6" : "1 0"}
            opacity=".24"
            transform={`rotate(${angle})`}
          />
        ))}
        {[258, 269, 285, 292].map((r, i) => (
          <circle
            key={r}
            r={r}
            opacity={i === 2 ? 0.65 : 0.36}
            strokeDasharray={i === 0 ? "2 5" : undefined}
          />
        ))}
        {Array.from({ length: 144 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${i * 2.5})`}
            d={i % 12 === 0 ? "M0 -266 V-297" : i % 3 === 0 ? "M0 -276 V-285" : "M0 -281 V-285"}
            opacity={i % 3 === 0 ? 0.82 : 0.48}
          />
        ))}
        {Object.entries(radii)
          .slice(0, 3)
          .map(([stage, r]) => (
            <g key={stage}>
              <circle
                r={r}
                opacity=".9"
                stroke={decorative ? "var(--brass)" : `var(--${stage})`}
                strokeWidth={decorative ? 1.2 : 1.9}
              />
              <circle r={r - 5} opacity=".34" strokeDasharray="1 5" />
            </g>
          ))}
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 30}) translate(0 -285)`}>
            {i % 3 === 0 ? (
              <>
                <path d="M0 -23 L6 0 0 19 -6 0Z" fill="var(--card)" />
                <path d="M0 -23 L6 0 0 19Z" fill="var(--brass)" />
              </>
            ) : (
              <path d="M0 -5 L4 0 0 5 -4 0Z" fill="var(--brass)" />
            )}
          </g>
        ))}
      </g>
      <g fill="var(--brass)">
        {Array.from({ length: 110 }, (_, i) => {
          const { x, y } = polar(i * 137.51, 80 + ((i * 83) % 197));
          return i % 10 === 0 ? (
            <path key={i} d={sparkle} opacity=".78" transform={`translate(${x} ${y}) scale(.82)`} />
          ) : (
            <circle key={i} cx={x} cy={y} r={i % 5 === 0 ? 1.8 : 0.95} opacity=".56" />
          );
        })}
        {Array.from({ length: Math.min(fixed, 120) }, (_, i) => {
          const { x, y } = polar(i * 137.51, radii.solidified);
          return (
            <path key={i} d={sparkle} transform={`translate(${x} ${y})`} className="fixed-star" />
          );
        })}
      </g>
      <g transform={decorative ? "scale(1.16)" : undefined}>
        <circle r="108" fill={`url(#${uid}light)`} className="animate-pulse-glow" />
        <g className="solar-rays" fill="none" stroke="var(--brass)">
          {Array.from({ length: 80 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 4.5})`}
              d={
                i % 5 === 0
                  ? "M-2 -46 L0 -77 2 -46Z"
                  : i % 5 === 2
                    ? "M0 -46 Q-3 -52 0 -57 T0 -68"
                    : "M0 -46 V-59"
              }
              fill={i % 5 === 0 ? "#f5bc4a" : "none"}
              strokeWidth={i % 5 === 0 ? 0.8 : 1}
              opacity={i % 5 === 0 ? 0.96 : 0.75}
            />
          ))}
          <circle r="43" />
          <circle r="40" strokeWidth=".6" />
        </g>
        <circle r="38" stroke="#b47723" fill={`url(#${uid}sun)`} />
        <g clipPath={`url(#${uid}disk)`}>
          <circle
            filter={`url(#${texture})`}
            r="38"
            opacity=".55"
            style={{ mixBlendMode: "overlay" }}
          />
        </g>
      </g>
      {decorative && planets.map((_, i) => <Planet key={i} index={i} texture={texture} />)}
    </svg>
  );
}

export function StarPattern() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1160 690"
      className="pointer-events-none absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
    >
      <g fill="var(--brass)">
        {Array.from({ length: 95 }, (_, i) => (
          <path
            key={i}
            d={sparkle}
            opacity={0.35 + (i % 4) * 0.16}
            transform={`translate(${(i * 717) % 1160} ${(i * i * 43) % 690}) scale(${i % 6 === 0 ? 1.23 : 0.48})`}
          />
        ))}
      </g>
      {[
        "30,460 90,480 119,545 187,518 213,575 119,545",
        "500,125 580,89 612,131 651,112 662,56 710,40",
        "965,628 997,577 1050,614 1119,576 1140,492",
      ].map((points) => (
        <g key={points} fill="var(--brass)">
          <polyline
            points={points}
            fill="none"
            stroke="var(--brass)"
            opacity=".4"
            strokeWidth=".75"
          />
          {points.split(" ").map((p, i) => (
            <path d={sparkle} key={i} transform={`translate(${p}) scale(.7)`} />
          ))}
        </g>
      ))}
    </svg>
  );
}
