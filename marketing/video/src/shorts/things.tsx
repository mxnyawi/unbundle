// The five things Monzo Perks includes, drawn as objects on a string. Flat
// shapes in the site's own palette; no provider's logo, mark or colours.
import { C } from "../theme";
import { clamp, mix, ramp, ring } from "./lib";

const S = 560;
const Box = ({ children }: { children: React.ReactNode }) => (
  <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: "drop-shadow(0 26px 22px rgb(25 28 51 / 22%))" }}>
    {children}
  </svg>
);
const Text = ({ x, y, size, children, fill = C.ink, weight = 850 }: { x: number; y: number; size: number; children: string; fill?: string; weight?: number }) => (
  <text x={x} y={y} textAnchor="middle" fontFamily="Figtree" fontWeight={weight} fontSize={size} letterSpacing="-0.035em" fill={fill}>{children}</text>
);

/** A sausage roll. `bite` is when a mouthful goes. */
export function SausageRoll({ t, bite }: { t: number; bite: number }) {
  const gone = t >= bite;
  const crumbs = Array.from({ length: 16 }, (_, i) => {
    const a = -2.6 + (i / 15) * 3.6;
    const v = 420 + ((i * 73) % 11) * 50;
    const d = t - bite;
    return { x: 450 + Math.cos(a) * v * d, y: 250 + Math.sin(a) * v * d + 1500 * d * d, r: 6 + (i % 4) * 4, on: d > 0 && d < 0.8 };
  });
  return (
    <Box>
      <defs>
        <linearGradient id="pastry" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f7c677" /><stop offset="0.5" stopColor="#e8a048" /><stop offset="1" stopColor="#bf7527" /></linearGradient>
        <mask id="bitten">
          <rect x="-50" y="-50" width="700" height="700" fill="#fff" />
          {gone && <g fill="#000"><circle cx="560" cy="205" r="66" /><circle cx="530" cy="290" r="62" /><circle cx="560" cy="375" r="66" /><rect x="545" y="140" width="120" height="300" /></g>}
        </mask>
      </defs>
      <g transform="rotate(-9 280 290)">
        <g mask="url(#bitten)">
          {/* the meat, seen at each end */}
          <rect x="6" y="226" width="548" height="132" rx="62" fill="#c97a68" />
          <ellipse cx="34" cy="292" rx="30" ry="60" fill="#dd9482" />
          {/* the pastry */}
          <path d="M44 196 C60 168 104 168 130 170 L436 170 C470 168 504 172 518 198 C536 236 536 344 518 386 C504 412 470 414 436 414 L130 414 C100 416 60 414 44 386 C62 340 62 240 44 196Z" fill="url(#pastry)" />
          <path d="M70 196 C150 180 420 180 500 200" stroke="#ffe0a6" strokeWidth="16" strokeLinecap="round" fill="none" opacity="0.8" />
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M${120 + i * 78} 186 C${142 + i * 78} 240 ${142 + i * 78} 300 ${118 + i * 78} 356`} stroke="#a86320" strokeWidth="13" strokeLinecap="round" fill="none" />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M${131 + i * 78} 188 C${153 + i * 78} 240 ${153 + i * 78} 300 ${130 + i * 78} 352`} stroke="#ffd48c" strokeWidth="6" strokeLinecap="round" fill="none" />
          ))}
        </g>
        {gone && <path d="M494 206 C506 230 482 246 470 266 C462 284 470 306 480 322 C498 336 506 356 496 374" stroke="#dd9482" strokeWidth="24" strokeLinecap="round" fill="none" />}
      </g>
      {crumbs.map((c, i) => c.on && <circle key={i} cx={c.x} cy={c.y} r={c.r} fill={i % 3 ? "#e8a048" : "#c97a68"} />)}
    </Box>
  );
}

/** A Railcard. Turns once on its string at `spin`. */
export function Railcard({ t, spin }: { t: number; spin: number }) {
  const turn = ramp(t, spin - 0.1, 0.75) * 360;
  const k = Math.cos((turn * Math.PI) / 180);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scaleX(${k === 0 ? 0.01 : k})` }}>
      <Box>
        <rect x="20" y="110" width="520" height="340" rx="40" fill={k < 0 ? "#a99be8" : C.phone} />
        {k > 0 ? (
          <>
            <rect x="20" y="350" width="520" height="100" fill="#a99be8" />
            <path d="M20 350h520v60a40 40 0 0 1-40 40H60a40 40 0 0 1-40-40z" fill="#a99be8" />
            <g transform="translate(66 150)" fill="none" stroke={C.ink} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
              <rect x="0" y="0" width="112" height="132" rx="28" /><path d="M0 74h112M56 0v74M22 164l18-28M90 164l-18-28" /><path d="M28 104h2M84 104h2" strokeWidth="16" />
            </g>
            <Text x={362} y={258} size={104}>1/3 off</Text>
            <Text x={280} y={420} size={62}>Railcard</Text>
          </>
        ) : (
          <rect x="20" y="180" width="520" height="70" fill={C.ink} />
        )}
      </Box>
    </div>
  );
}

/** A cinema ticket. The stub tears off at `tear`. */
export function Ticket({ t, tear }: { t: number; tear: number }) {
  const d = Math.max(0, t - tear);
  const pull = ramp(t, tear - 0.22, 0.22) * 10;
  const body = "M36 130 H372 V440 H36 a30 30 0 0 1-30-30 V330 a42 42 0 0 0 0-90 V160 a30 30 0 0 1 30-30Z";
  const stub = "M372 130 H524 a30 30 0 0 1 30 30 V240 a42 42 0 0 0 0 90 V410 a30 30 0 0 1-30 30 H372Z";
  return (
    <Box>
      <g transform={`translate(0 0)`}>
        <path d={body} fill={C.tv} />
        <path d="M46 172h286v226H46z" fill="none" stroke={C.ink} strokeWidth="7" opacity="0.9" />
        <Text x={189} y={268} size={78}>Cinema</Text>
        <Text x={189} y={348} size={62} weight={700}>Admit one</Text>
      </g>
      {d < 1 && (
        <g transform={`translate(${pull + d * 420} ${-Math.max(0, d) * 260 + 2400 * d * d}) rotate(${pull * 0.4 + d * 210} 462 285)`}>
          <path d={stub} fill="#ffd66b" />
          <path d="m462 218 19 44 47 5-36 31 11 47-41-25-41 25 11-47-36-31 47-5z" fill={C.ink} />
        </g>
      )}
      {d === 0 && <path d="M372 140v300" stroke={C.ink} strokeWidth="7" strokeDasharray="3 20" strokeLinecap="round" />}
    </Box>
  );
}

/** A takeaway bag, for the delivery membership. */
export function Bag() {
  return (
    <Box>
      <path d="M190 150 C190 40 370 40 370 150" fill="none" stroke="#a88a5e" strokeWidth="20" strokeLinecap="round" />
      <path d="M96 150 H464 L494 520 a22 22 0 0 1-22 22 H88 a22 22 0 0 1-22-22Z" fill="#ecd6b4" />
      <path d="M96 150 H464 L470 222 C360 246 200 246 90 222Z" fill="#dcc096" />
      <path d="M400 150 H464 L494 520 a22 22 0 0 1-22 22 H424Z" fill="#dcc096" opacity="0.7" />
      <rect x="116" y="290" width="320" height="176" rx="30" fill={C.white} />
      <Text x={276} y={372} size={92}>£0</Text>
      <Text x={276} y={434} size={50} weight={750}>delivery fee</Text>
    </Box>
  );
}

/** A video with the advert knocked off it at `drop`. */
export function Player({ t, drop }: { t: number; drop: number }) {
  const d = Math.max(0, t - drop);
  return (
    <Box>
      <rect x="10" y="110" width="540" height="340" rx="46" fill={C.ink} />
      <path d="M240 210v120l104-60z" fill={C.white} stroke={C.white} strokeWidth="18" strokeLinejoin="round" />
      <rect x="54" y="392" width="452" height="14" rx="7" fill="rgb(255 255 255 / 28%)" />
      <rect x="54" y="392" width={mix(120, 330, clamp((t - drop + 1) / 3))} height="14" rx="7" fill={C.white} />
      {d < 0.9 && (
        <g transform={`translate(${d * 260} ${-420 * d + 3000 * d * d}) rotate(${d * 200 + ring(t, drop, 5, 0.1) * 8} 120 180)`}>
          <rect x="50" y="146" width="150" height="80" rx="22" fill={C.tv} />
          <Text x={125} y={204} size={56}>Ad</Text>
        </g>
      )}
    </Box>
  );
}
