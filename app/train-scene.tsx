const arches = Array.from({ length: 9 }, (_, i) => 412 + i * 70);
const bridge =
  "M380 214H1060V420H380Z" + arches.map((x) => `M${x} 420V274a24 24 0 0 1 48 0V420Z`).join("");

function Carriage({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path className="coupling" d="M-6 206h8" />
      <rect className="blue" x="0" y="176" width="78" height="32" rx="4" />
      <rect className="roof" x="2" y="173" width="74" height="6" rx="3" />
      {[8, 24, 40, 56].map((w) => (
        <rect className="window" key={w} x={w} y="184" width="12" height="9" rx="1.5" />
      ))}
      <path className="stripe" d="M0 199h78" />
      <path className="wheels" d="M14 210h.01M24 210h.01M54 210h.01M64 210h.01" />
    </g>
  );
}

function Palm({ className }: { className: string }) {
  return (
    <g className={className}>
      <path className="trunk" d="M0 0C6-46 2-92 16-138" />
      <g className="fronds">
        <path d="M16-138C-2-164-34-162-48-138-28-146-6-146 16-138Z" />
        <path d="M16-138C-8-146-34-130-38-102-24-122-6-132 16-138Z" />
        <path d="M16-138C32-166 66-164 80-140 60-148 38-146 16-138Z" />
        <path d="M16-138C40-146 66-130 70-102 56-122 38-132 16-138Z" />
        <path d="M16-138C10-162 24-184 48-188 34-172 24-156 16-138Z" />
      </g>
    </g>
  );
}

/** The blue hill-country train crossing Ella's Nine Arch Bridge. Decoration only. */
export default function TrainScene() {
  return (
    <svg
      className="train-scene"
      viewBox="0 0 1440 398"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <circle className="sun-glow" cx="860" cy="128" r="92" />
      <circle className="sun" cx="860" cy="128" r="50" />
      <g className="cloud">
        <path d="M430 92a17 17 0 0 1 30-11 24 24 0 0 1 45 5 14 14 0 0 1 3 28H438a12 12 0 0 1-8-22Z" />
      </g>
      <g className="cloud slow">
        <path d="M1010 66a14 14 0 0 1 25-9 20 20 0 0 1 38 4 12 12 0 0 1 2 24h-58a10 10 0 0 1-7-19Z" />
      </g>
      <g className="birds">
        <path d="M600 70q8-9 14 0 6-9 14 0M636 84q6-7 11 0 5-7 11 0M650 56q6-7 11 0 5-7 11 0" />
      </g>
      <path
        className="far"
        d="M0 214C110 150 196 176 290 128 372 88 430 178 520 172 606 166 640 96 726 118 806 138 842 204 936 178 1022 154 1066 84 1160 112 1262 142 1330 176 1440 138V420H0Z"
      />
      <path
        className="mid"
        d="M0 264C150 196 262 232 392 206 520 182 610 236 724 224 846 210 930 176 1050 204 1186 234 1290 204 1440 222V420H0Z"
      />
      <path
        className="tea"
        d="M380 246C520 214 620 262 740 250S960 212 1080 238M380 274C520 244 620 290 740 278S960 242 1080 266M380 302C520 274 620 318 740 306S960 272 1080 294M380 330C520 304 620 346 740 334S960 302 1080 322"
      />
      <g className="train">
        <Carriage x={0} />
        <Carriage x={84} />
        <Carriage x={168} />
        <g transform="translate(252 0)">
          <path className="coupling" d="M-6 206h8" />
          <path className="blue" d="M0 176H62C78 176 88 190 90 208H0Z" />
          <rect className="roof" x="2" y="173" width="60" height="6" rx="3" />
          <path className="window" d="M60 182h5c7 0 11 5 14 12H60Z" />
          <path className="vents" d="M10 186h34M10 191h34" />
          <path className="stripe" d="M0 199h87" />
          <path className="wheels" d="M14 210h.01M25 210h.01M58 210h.01M69 210h.01" />
          <circle className="lamp" cx="87" cy="202" r="3" />
        </g>
      </g>
      <path className="bridge" fillRule="evenodd" d={bridge} />
      <path className="deck" d="M380 216H1060M380 228H1060" />
      {/* Hills at both ends hide the train before it enters and after it leaves. */}
      <path
        className="near"
        d="M0 176C120 128 262 118 350 168 404 200 414 262 462 306 490 332 540 368 600 420H0Z"
      />
      <path
        className="near"
        d="M1440 156C1330 112 1180 116 1092 164 1036 196 1026 264 976 308 948 332 898 368 840 420H1440Z"
      />
      <path
        className="tea light"
        d="M0 214C130 170 250 160 336 208M0 248C130 206 262 196 372 256M0 282C140 244 280 238 408 300M1440 194C1330 152 1196 154 1108 202M1440 230C1320 190 1180 190 1070 252M1440 266C1310 230 1160 230 1034 298"
      />
      <path
        className="ground"
        d="M0 340C140 312 260 352 400 366 520 378 610 362 720 370 850 380 960 356 1080 350 1220 342 1330 318 1440 330V421H0Z"
      />
      <g transform="translate(452 392)">
        <Palm className="palm" />
      </g>
      <g transform="translate(168 384) scale(1.15)">
        <Palm className="palm late" />
      </g>
      <g transform="translate(1010 394) scale(-0.9 0.9)">
        <Palm className="palm late" />
      </g>
      <g transform="translate(1296 384) scale(-1.2 1.2)">
        <Palm className="palm" />
      </g>
    </svg>
  );
}
