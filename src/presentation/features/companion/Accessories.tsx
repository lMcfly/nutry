import type { AccessoryId } from '@domain/companion';

/**
 * Calques d'accessoires de Nutry, dessinés dans le repère du SVG (0 0 120 130) : boule
 * centrée en (60, 76), yeux à y = 68. Un calque par emplacement (tête, visage, cou, corps).
 * `clipId` : découpe à la forme de la boule (tablier, écharpe).
 */
interface AccessoryProps {
  readonly clipId: string;
}

function Leaf() {
  return (
    <g>
      <path
        d="M60 38 C60 30 61 26 63 22"
        stroke="#3f8f4a"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M62 30 C64 14 80 8 90 12 C90 26 78 34 62 30 Z" fill="#4caf50" />
      <path
        d="M62 30 C70 22 78 17 86 14"
        stroke="#2f7d3a"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M60 34 C50 24 38 24 32 18 C36 8 54 12 60 34 Z" fill="#7bc96f" />
    </g>
  );
}

function ChefHat() {
  return (
    <g stroke="#dcd6cc" strokeWidth="1.2">
      <circle cx="44" cy="22" r="10" fill="#fff" />
      <circle cx="60" cy="15" r="12" fill="#fff" />
      <circle cx="76" cy="22" r="10" fill="#fff" />
      <rect x="42" y="26" width="36" height="14" rx="4" fill="#fff" />
      <path d="M42 36 H78" stroke="#e9e3d8" />
    </g>
  );
}

function Beanie() {
  return (
    <g>
      <path d="M31 46 C30 20 46 12 60 12 C74 12 90 20 89 46 Z" fill="#ec6a5a" />
      <path
        d="M44 16 C40 26 39 36 39 46 M60 12 V46 M76 16 C80 26 81 36 81 46"
        stroke="#d24e3f"
        strokeWidth="2"
        fill="none"
      />
      <rect x="28" y="40" width="64" height="12" rx="6" fill="#c94a3c" />
      <path
        d="M36 42 V50 M46 42 V50 M56 42 V50 M66 42 V50 M76 42 V50 M86 42 V50"
        stroke="#a83a2e"
        strokeWidth="1.5"
      />
      <circle cx="60" cy="10" r="7" fill="#fff4e6" />
    </g>
  );
}

function FruitCrown() {
  return (
    <g>
      <path
        d="M33 46 Q60 18 87 46"
        stroke="#4c9a55"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M44 33 l-6 -6 M76 33 l6 -6" stroke="#4c9a55" strokeWidth="3" strokeLinecap="round" />
      <circle cx="38" cy="42" r="6" fill="#e0457a" />
      <circle cx="49" cy="31" r="6.5" fill="#ff9a3c" />
      <circle cx="60" cy="27" r="7" fill="#e8404a" />
      <circle cx="71" cy="31" r="6.5" fill="#8a5bd6" />
      <circle cx="82" cy="42" r="6" fill="#ffd23c" />
      <circle cx="60" cy="25" r="1.8" fill="#fff" opacity=".7" />
    </g>
  );
}

function Glasses() {
  return (
    <g fill="#ffffff" fillOpacity=".25" stroke="#3a2f4d" strokeWidth="2.6">
      <circle cx="46" cy="68" r="11" />
      <circle cx="74" cy="68" r="11" />
      <path d="M57 67 Q60 64 63 67" fill="none" />
      <path d="M35 66 L28 63 M85 66 L92 63" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Scarf({ clipId }: AccessoryProps) {
  return (
    <g>
      <g clipPath={`url(#${clipId})`}>
        <path d="M10 94 Q60 112 110 94 V108 Q60 126 10 108 Z" fill="#e8564b" />
        <path
          d="M24 99 L28 114 M44 104 L47 119 M64 106 L66 121 M84 104 L85 118"
          stroke="#ffd3cc"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <path d="M78 108 L92 106 L97 128 L84 130 Z" fill="#cf3f35" />
      <path
        d="M82 118 L95 116 M83 124 L96 122"
        stroke="#ffd3cc"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </g>
  );
}

function Apron({ clipId }: AccessoryProps) {
  return (
    <g>
      <g clipPath={`url(#${clipId})`}>
        <path d="M34 106 Q60 100 86 106 L96 130 H24 Z" fill="#ffffff" />
        <path d="M34 106 Q60 100 86 106" stroke="#d9d3c8" strokeWidth="1.5" fill="none" />
        <rect
          x="48"
          y="111"
          width="24"
          height="12"
          rx="4"
          fill="#fff7ec"
          stroke="#e5ddd0"
          strokeWidth="1.2"
        />
      </g>
      <path
        d="M38 105 Q60 96 82 105"
        stroke="#e8c38a"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

/** Bandeau de sport : ruban tendu autour du front, liseré blanc et petit nœud sur le côté. */
function Headband() {
  return (
    <g>
      <path d="M29 53 Q60 36 91 53 L91 62 Q60 45 29 62 Z" fill="#2f86d6" />
      <path d="M29 57.5 Q60 40.5 91 57.5" stroke="#ffffff" strokeWidth="2.2" fill="none" />
      <path d="M29 53 Q60 36 91 53" stroke="#1f64a8" strokeWidth="1.2" fill="none" />
      <path d="M86 52 L100 44 L98 58 Z" fill="#2f86d6" />
      <path d="M86 56 L99 64 L94 50 Z" fill="#1f64a8" />
      <circle cx="87" cy="54" r="3.2" fill="#1f64a8" />
    </g>
  );
}

/** Casquette de sport : dôme rouge, bouton, visière large vue de face. */
function Cap() {
  return (
    <g>
      <path d="M31 50 C30 20 90 20 89 50 Z" fill="#e0483f" />
      <path
        d="M60 22 V50 M45 26 C42 34 40 42 40 50 M75 26 C78 34 80 42 80 50"
        stroke="#bd3730"
        strokeWidth="1.6"
        fill="none"
      />
      <circle cx="60" cy="22" r="3" fill="#bd3730" />
      <ellipse cx="60" cy="50" rx="40" ry="7" fill="#b9332b" />
      <path d="M22 52 Q60 62 98 52 Q60 47 22 52 Z" fill="#d23f36" />
      <path d="M52 36 H68" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity=".9" />
    </g>
  );
}

/** Serviette de sport posée sur les épaules, deux pans qui pendent, liserés blancs. */
function Towel({ clipId }: AccessoryProps) {
  return (
    <g>
      <g clipPath={`url(#${clipId})`}>
        <path d="M10 92 Q60 110 110 92 V106 Q60 124 10 106 Z" fill="#7cc0e8" />
        <path d="M10 99 Q60 117 110 99" stroke="#ffffff" strokeWidth="2.4" fill="none" />
      </g>
      <path d="M34 103 L52 108 L50 130 L33 127 Z" fill="#8ccbf0" />
      <path d="M70 108 L88 103 L87 127 L70 130 Z" fill="#7cc0e8" />
      <path
        d="M33 116 L51 119 M70 119 L87 116"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Médaille : ruban en V autour du cou, disque doré avec une étoile. */
function Medal() {
  return (
    <g>
      <path d="M38 92 L60 116 L68 111 L48 90 Z" fill="#e8564b" />
      <path d="M82 92 L60 116 L52 111 L72 90 Z" fill="#2f86d6" />
      <circle cx="60" cy="118" r="10.5" fill="#f2c230" stroke="#c9981a" strokeWidth="1.8" />
      <circle cx="60" cy="118" r="7" fill="none" stroke="#c9981a" strokeWidth="1.2" />
      <path
        d="M60 112.5 l1.7 3.6 l3.9 .5 l-2.9 2.7 l.8 3.9 l-3.5 -2 l-3.5 2 l.8 -3.9 l-2.9 -2.7 l3.9 -.5 Z"
        fill="#fff3b8"
      />
    </g>
  );
}

/** Chapeau de paille : large bord ondulé, calotte ronde, ruban sauge et petite fleur. */
function StrawHat() {
  return (
    <g>
      <ellipse cx="60" cy="44" rx="50" ry="10" fill="#e9c77b" />
      <path d="M14 44 Q60 58 106 44" stroke="#cfa95a" strokeWidth="1.6" fill="none" />
      <path d="M36 44 C36 18 84 18 84 44 Z" fill="#f1d38f" />
      <path d="M36 40 Q60 47 84 40 L84 44 Q60 51 36 44 Z" fill="#6f9e7f" />
      <path
        d="M42 30 Q60 24 78 30 M38 37 Q60 31 82 37"
        stroke="#d8b467"
        strokeWidth="1.3"
        fill="none"
      />
      <circle cx="76" cy="42" r="4.2" fill="#ff9fb4" />
      <circle cx="76" cy="42" r="1.6" fill="#ffe08a" />
    </g>
  );
}

/** Couronne de fleurs : tige verte et cinq fleurs pastel. */
function FlowerCrown() {
  const flowers = [
    { x: 34, y: 46, c: '#ffb3c6' },
    { x: 46, y: 37, c: '#fff1a8' },
    { x: 60, y: 34, c: '#c9b6ff' },
    { x: 74, y: 37, c: '#ffc59e' },
    { x: 86, y: 46, c: '#ffb3c6' },
  ];
  return (
    <g>
      <path d="M30 48 Q60 26 90 48" stroke="#6aa86f" strokeWidth="3.4" fill="none" />
      <path
        d="M40 41 l-5 -3 M54 35 l-3 -5 M68 35 l3 -5 M82 41 l5 -3"
        stroke="#6aa86f"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {flowers.map((f) => (
        <g key={f.x}>
          {[0, 72, 144, 216, 288].map((a) => (
            <circle
              key={a}
              cx={f.x + Math.cos((a * Math.PI) / 180) * 3.6}
              cy={f.y + Math.sin((a * Math.PI) / 180) * 3.6}
              r="3"
              fill={f.c}
            />
          ))}
          <circle cx={f.x} cy={f.y} r="2.2" fill="#f2b632" />
        </g>
      ))}
    </g>
  );
}

/** Lunettes de soleil : verres sombres arrondis avec un reflet. */
function Sunglasses() {
  return (
    <g>
      <path d="M33 62 H57 Q57 78 45 78 Q33 78 33 62 Z" fill="#2f3a3f" />
      <path d="M63 62 H87 Q87 78 75 78 Q63 78 63 62 Z" fill="#2f3a3f" />
      <path d="M57 64 Q60 61 63 64" stroke="#2f3a3f" strokeWidth="2.6" fill="none" />
      <path
        d="M33 63 L27 60 M87 63 L93 60"
        stroke="#2f3a3f"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M37 66 L44 66" stroke="#8fb9d0" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M67 66 L74 66" stroke="#8fb9d0" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  );
}

/** Nœud papillon corail à pois. */
function BowTie() {
  return (
    <g>
      <path d="M60 104 L42 95 Q38 104 42 113 Z" fill="#e2735a" />
      <path d="M60 104 L78 95 Q82 104 78 113 Z" fill="#e2735a" />
      <rect x="55" y="99" width="10" height="10" rx="3" fill="#c95a43" />
      <circle cx="46" cy="101" r="1.4" fill="#ffe1d6" />
      <circle cx="47" cy="108" r="1.4" fill="#ffe1d6" />
      <circle cx="74" cy="101" r="1.4" fill="#ffe1d6" />
      <circle cx="73" cy="108" r="1.4" fill="#ffe1d6" />
    </g>
  );
}

/** Pull tricoté : bas de la boule couvert de maille sauge, col côtelé. */
function Sweater({ clipId }: AccessoryProps) {
  return (
    <g clipPath={`url(#${clipId})`}>
      <path d="M10 98 Q60 88 110 98 V130 H10 Z" fill="#7fae8f" />
      <path d="M10 98 Q60 88 110 98 V104 Q60 94 10 104 Z" fill="#6a9a7b" />
      <path
        d="M30 110 l4 5 4 -5 M46 108 l4 5 4 -5 M62 108 l4 5 4 -5 M78 110 l4 5 4 -5"
        stroke="#e7f1ea"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </g>
  );
}

/** Pull de Noël : rouge baie, frise de flocons et petit sapin brodé. */
function ChristmasSweater({ clipId }: AccessoryProps) {
  return (
    <g clipPath={`url(#${clipId})`}>
      <path d="M10 98 Q60 88 110 98 V130 H10 Z" fill="#c8524a" />
      <path d="M10 98 Q60 88 110 98 V104 Q60 94 10 104 Z" fill="#f4ede0" />
      <path d="M10 103 Q60 93 110 103" stroke="#3f7a57" strokeWidth="2" fill="none" />
      {[24, 42, 78, 96].map((x) => (
        <path
          key={x}
          d={`M${x} 110 v8 M${x - 4} 114 h8 M${x - 3} 111 l6 6 M${x + 3} 111 l-6 6`}
          stroke="#fff4e6"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ))}
      <path d="M60 106 L67 118 H53 Z" fill="#4f9a66" />
      <path d="M60 111 L66 122 H54 Z" fill="#3f7a57" />
      <circle cx="60" cy="105" r="1.8" fill="#f8dc7a" />
    </g>
  );
}

/** Calque d'un accessoire (dessin dans le repère de Nutry). */
export function AccessoryLayer({
  id,
  clipId,
}: {
  readonly id: AccessoryId;
  readonly clipId: string;
}) {
  switch (id) {
    case 'feuille':
      return <Leaf />;
    case 'toque-de-chef':
      return <ChefHat />;
    case 'bonnet':
      return <Beanie />;
    case 'couronne-de-fruits':
      return <FruitCrown />;
    case 'lunettes-rondes':
      return <Glasses />;
    case 'echarpe':
      return <Scarf clipId={clipId} />;
    case 'tablier':
      return <Apron clipId={clipId} />;
    case 'bandeau':
      return <Headband />;
    case 'casquette':
      return <Cap />;
    case 'serviette':
      return <Towel clipId={clipId} />;
    case 'medaille':
      return <Medal />;
    case 'chapeau-de-paille':
      return <StrawHat />;
    case 'couronne-de-fleurs':
      return <FlowerCrown />;
    case 'lunettes-de-soleil':
      return <Sunglasses />;
    case 'noeud-papillon':
      return <BowTie />;
    case 'pull-tricot':
      return <Sweater clipId={clipId} />;
    case 'pull-de-noel':
      return <ChristmasSweater clipId={clipId} />;
  }
}
