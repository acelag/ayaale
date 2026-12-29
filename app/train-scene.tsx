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

function Sigiriya() {
  return (
    <g>
      <path
        className="rock"
        d="M478 226C484 196 494 178 493 154 492 128 486 106 500 92 512 82 530 84 546 78 570 72 596 74 616 82 634 88 638 104 634 122 630 142 640 160 645 180 649 198 654 210 660 226Z"
      />
      <path
        className="rock-shade"
        d="M598 75C626 78 640 92 634 122 630 142 640 160 645 180 649 198 654 210 660 226H612C606 190 616 160 608 130 604 108 610 92 598 75Z"
      />
      <path
        className="rock-lines"
        d="M520 98C516 122 524 144 518 170M546 92C552 118 542 140 548 168M576 90C572 114 582 136 576 164"
      />
      <path
        className="rock-top"
        d="M497 95C502 84 514 86 520 81 530 74 540 80 548 74 558 66 568 74 578 71 590 66 598 74 608 76 620 76 632 84 634 94 600 84 540 86 497 95Z"
      />
    </g>
  );
}

function LotusTower() {
  return (
    <g>
      <path className="tower" d="M922 226 926 84H938L942 226Z" />
      <path className="tower-mast" d="M932 44V6" />
      <path
        className="petal back"
        d="M932 88C910 78 904 60 908 42 920 46 928 54 932 64 936 54 944 46 956 42 960 60 954 78 932 88Z"
      />
      <path
        className="petal"
        d="M932 90C914 84 902 72 898 54 914 56 926 66 932 78 938 66 950 56 966 54 962 72 950 84 932 90Z"
      />
      <path className="petal front" d="M932 90C920 78 920 58 932 42 944 58 944 78 932 90Z" />
    </g>
  );
}

/**
 * The blue hill-country train crossing Ella's Nine Arch Bridge, with mountains, Sigiriya and the
 * Lotus Tower behind it and a beach in front. Decoration only.
 */
export default function TrainScene() {
  return (
    <svg
      className="train-scene"
      viewBox="0 0 1440 424"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <circle className="sun-glow" cx="776" cy="124" r="92" />
      <circle className="sun" cx="776" cy="124" r="50" />
      <g className="cloud">
        <path d="M430 92a17 17 0 0 1 30-11 24 24 0 0 1 45 5 14 14 0 0 1 3 28H438a12 12 0 0 1-8-22Z" />
      </g>
      <g className="cloud slow">
        <path d="M1010 66a14 14 0 0 1 25-9 20 20 0 0 1 38 4 12 12 0 0 1 2 24h-58a10 10 0 0 1-7-19Z" />
      </g>
      <g className="birds">
        <path d="M676 34q8-9 14 0 6-9 14 0M712 48q6-7 11 0 5-7 11 0M726 20q6-7 11 0 5-7 11 0" />
      </g>
      <path
        className="far"
        d="M0 190 80 112 150 165 262 48 350 142 412 92 480 172 560 150 680 182 744 134 800 172 858 140 910 182 990 156 1072 74 1130 126 1204 36 1310 150 1376 96 1440 142V424H0Z"
      />
      <path
        className="peaks"
        d="M80 112 150 165 116 176 96 150ZM262 48 350 142 300 160 288 108 268 92ZM412 92 480 172 440 178 430 138ZM744 134 800 172 768 178ZM1072 74 1130 126 1106 160 1090 114ZM1204 36 1310 150 1252 160 1236 100 1212 84ZM1376 96 1440 142V170L1396 134Z"
      />
      <Sigiriya />
      <LotusTower />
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
        className="sand"
        d="M0 330C140 306 260 344 400 352 520 358 610 346 720 352 850 360 960 342 1080 338 1220 332 1330 310 1440 322V425H0Z"
      />
      <g className="wave">
        <path
          className="foam"
          d="M-60 374C60 360 170 384 300 382S540 364 680 374 920 390 1060 378 1300 358 1500 372V425H-60Z"
        />
        <path
          className="sea"
          d="M-60 380C60 366 170 390 300 388S540 370 680 380 920 396 1060 384 1300 364 1500 378V425H-60Z"
        />
      </g>
      <path
        className="ripples"
        d="M250 402h46M318 396h22M560 394h40M622 402h20M850 406h48M1120 396h40M1180 404h22"
      />
      {/* Deep water in the footer's color, so the picture runs into it. */}
      <path
        className="deep"
        d="M0 414C180 402 340 420 540 414S900 406 1080 414 1320 420 1440 410V426H0Z"
      />
      <g transform="translate(748 366)">
        <path className="pole" d="M0 0 8-46" />
        <path className="shade" d="M-22-38C-16-56 0-62 12-59 28-56 38-44 38-28Z" />
        <path className="shade-stripe" d="M-3-34.500C-1-46 4-55 12-59 18-50 20-42 19-31Z" />
        <path className="towel" d="M20 2 54-2 60 4 24 8Z" />
      </g>
      <g transform="translate(440 372)">
        <Palm className="palm" />
      </g>
      <g transform="translate(168 356) scale(1.15)">
        <Palm className="palm late" />
      </g>
      <g transform="translate(1012 366) scale(-0.9 0.9)">
        <Palm className="palm late" />
      </g>
      <g transform="translate(1296 350) scale(-1.2 1.2)">
        <Palm className="palm" />
      </g>
    </svg>
  );
}
