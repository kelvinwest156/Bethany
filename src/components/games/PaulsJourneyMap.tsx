import React, { useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import { MapPin, Compass, RotateCcw, ArrowRight } from 'lucide-react';
import { PAUL_MAP_STOPS, type BibleMapStop } from '../../data/bibleContent';
import { gameSound } from '../../utils/sound';

interface PaulsJourneyMapProps {
  onComplete: (talents: number, detail: string, unlockedBadge?: string) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface StopResult {
  stop: BibleMapStop;
  guessX: number;
  guessY: number;
  points: number;
  label: string;
}

export const PaulsJourneyMap: React.FC<PaulsJourneyMapProps> = ({ onComplete }) => {
  const [stops, setStops] = useState<BibleMapStop[]>(() => shuffle(PAUL_MAP_STOPS).slice(0, 5));
  const [idx, setIdx] = useState(0);
  const [currentGuess, setCurrentGuess] = useState<StopResult | null>(null);
  const [history, setHistory] = useState<StopResult[]>([]);
  const [done, setDone] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const currentStop = stops[idx];
  const totalScore = history.reduce((sum, r) => sum + r.points, 0) + (currentGuess ? currentGuess.points : 0);

  function handleMapClick(e: React.MouseEvent<SVGSVGElement>) {
    if (done || currentGuess || !svgRef.current || !currentStop) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 800;
    const y = ((e.clientY - rect.top) / rect.height) * 460;

    const dist = Math.hypot(x - currentStop.x, y - currentStop.y);
    let points = 15;
    let label = 'Off Course';
    if (dist <= 38) {
      points = 100;
      label = 'Bullseye! 🎯';
      gameSound.correct();
    } else if (dist <= 88) {
      points = 70;
      label = 'Very Close!';
      gameSound.correct();
    } else if (dist <= 155) {
      points = 40;
      label = 'Nearby';
      gameSound.pinDrop();
    } else {
      gameSound.wrong();
    }

    setCurrentGuess({ stop: currentStop, guessX: x, guessY: y, points, label });
  }

  function handleNext() {
    if (!currentGuess) return;
    const nextHistory = [...history, currentGuess];
    setHistory(nextHistory);
    setCurrentGuess(null);

    if (idx + 1 < stops.length) {
      setIdx((i) => i + 1);
    } else {
      setDone(true);
      const finalScore = nextHistory.reduce((s, r) => s + r.points, 0);
      const talents = Math.max(20, Math.round(finalScore / 4));
      if (finalScore >= 350) {
        gameSound.victory();
        confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
      }
      onComplete(
        talents,
        `Paul’s Journey Map — ${finalScore}/500 accuracy`,
        finalScore >= 350 ? 'paul_compass' : undefined
      );
    }
  }

  function restart() {
    setStops(shuffle(PAUL_MAP_STOPS).slice(0, 5));
    setIdx(0);
    setCurrentGuess(null);
    setHistory([]);
    setDone(false);
    gameSound.tap();
  }

  // Build glowing trail connecting discovered stops
  const discovered = [...history.map((h) => h.stop), ...(currentGuess ? [currentGuess.stop] : [])];

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-enter">
      {/* Compact Clue HUD */}
      {!done && currentStop && (
        <div className="min-card p-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="micro-label">
              Stop {idx + 1} of {stops.length} · Tap the Map to Drop Pin
            </span>
            <span className="font-mono-code font-bold text-[#1F4B38]">{totalScore} pts</span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-[#111315] leading-snug">
            “{currentStop.clue}”
          </p>
        </div>
      )}

      {/* Interactive Stylized Illustrated Biblical World SVG Map */}
      <div className="min-card p-2 sm:p-3 overflow-hidden">
        <div className="relative rounded-2xl overflow-hidden bg-[#DCEEF6] border border-black/[0.06] select-none">
          <svg
            ref={svgRef}
            viewBox="0 0 800 460"
            onClick={handleMapClick}
            className={`w-full h-auto block ${!currentGuess && !done ? 'cursor-crosshair' : 'cursor-default'}`}
            role="img"
            aria-label="Interactive Biblical Mediterranean and Holy Land Map"
          >
            {/* Sea gradient */}
            <defs>
              <linearGradient id="medSea" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#D7ECF5" />
                <stop offset="100%" stopColor="#E6F3F8" />
              </linearGradient>
            </defs>
            <rect width="800" height="460" fill="url(#medSea)" />

            {/* Subtle latitude/longitude grid */}
            <g stroke="#0284C7" strokeOpacity="0.08" strokeWidth="1">
              <line x1="0" y1="115" x2="800" y2="115" />
              <line x1="0" y1="230" x2="800" y2="230" />
              <line x1="0" y1="345" x2="800" y2="345" />
              <line x1="200" y1="0" x2="200" y2="460" />
              <line x1="400" y1="0" x2="400" y2="460" />
              <line x1="600" y1="0" x2="600" y2="460" />
            </g>

            {/* Stylized Landmasses (Italy, Greece, Asia Minor, Syria/Israel, Egypt, Islands) */}
            <g fill="#F4EDE0" stroke="#D5C6AF" strokeWidth="1.8" strokeLinejoin="round">
              {/* Italy & Sicily */}
              <path d="M 40,20 L 145,20 L 190,115 L 245,190 L 222,225 L 188,200 L 160,165 L 105,120 L 40,80 Z" />
              <path d="M 155,222 L 195,225 L 180,252 L 148,242 Z" />

              {/* Greece & Macedonia */}
              <path d="M 275,20 L 425,20 L 428,118 L 390,132 L 372,175 L 385,215 L 352,238 L 325,225 L 330,192 L 308,155 L 285,112 Z" />

              {/* Crete */}
              <path d="M 358,288 L 440,295 L 435,312 L 354,304 Z" />

              {/* Asia Minor (Turkey) + Syria + Israel + Egypt */}
              <path d="M 442,60 L 795,55 L 795,455 L 485,455 L 485,392 L 580,388 L 656,396 L 668,358 L 672,300 L 675,230 L 666,204 L 622,202 L 560,218 L 490,228 L 448,214 L 440,168 L 456,120 Z" />

              {/* Cyprus */}
              <path d="M 580,264 L 628,255 L 622,272 L 585,274 Z" />

              {/* Patmos (small island) */}
              <circle cx="434" cy="238" r="4.5" />
            </g>

            {/* Sea of Galilee, Jordan River & Dead Sea */}
            <g fill="#7CC2DD" stroke="#5EA9C7" strokeWidth="1.2">
              <ellipse cx="687" cy="312" rx="5" ry="8" />
              <line x1="687" y1="320" x2="689" y2="352" strokeWidth="1.6" />
              <ellipse cx="690" cy="364" rx="5.5" ry="13" />
            </g>

            {/* Region Watermarks (Subtle Geographic Hints) */}
            <g
              fill="#7D7260"
              fillOpacity="0.55"
              fontSize="11"
              fontWeight="600"
              letterSpacing="2.2"
              fontFamily="Inter, sans-serif"
            >
              <text x="88" y="88">ITALY</text>
              <text x="315" y="102">MACEDONIA</text>
              <text x="515" y="148">ASIA MINOR</text>
              <text x="702" y="255">SYRIA</text>
              <text x="706" y="346">ISRAEL</text>
              <text x="540" y="428">EGYPT</text>
              <text x="235" y="340" fill="#2E6F8E" fillOpacity="0.45">
                MEDITERRANEAN SEA
              </text>
            </g>

            {/* Subtle clickable anchor dots for all 12 biblical cities */}
            {PAUL_MAP_STOPS.map((city) => (
              <circle
                key={city.id}
                cx={city.x}
                cy={city.y}
                r="4"
                fill="#111315"
                fillOpacity="0.22"
              />
            ))}

            {/* Glowing Golden Route Connecting Discovered Stops */}
            {discovered.length > 1 && (
              <polyline
                fill="none"
                stroke="#C68728"
                strokeWidth="2.5"
                strokeDasharray="6 5"
                points={discovered.map((s) => `${s.x},${s.y}`).join(' ')}
              />
            )}

            {/* Past Discovered City Markers */}
            {history.map((h) => (
              <g key={h.stop.id}>
                <circle cx={h.stop.x} cy={h.stop.y} r="6" fill="#1F4B38" stroke="#FFF" strokeWidth="2" />
                <text
                  x={h.stop.x}
                  y={h.stop.y - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#1F4B38"
                >
                  {h.stop.name}
                </text>
              </g>
            ))}

            {/* Current Round Guess vs True Location */}
            {currentGuess && (
              <g>
                <line
                  x1={currentGuess.guessX}
                  y1={currentGuess.guessY}
                  x2={currentGuess.stop.x}
                  y2={currentGuess.stop.y}
                  stroke="#B9382C"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                {/* Player's dropped pin */}
                <circle
                  cx={currentGuess.guessX}
                  cy={currentGuess.guessY}
                  r="6.5"
                  fill="#B9382C"
                  stroke="#FFF"
                  strokeWidth="2"
                />
                {/* True city pulsing target */}
                <circle
                  cx={currentGuess.stop.x}
                  cy={currentGuess.stop.y}
                  r="16"
                  fill="#1F4B38"
                  fillOpacity="0.18"
                />
                <circle
                  cx={currentGuess.stop.x}
                  cy={currentGuess.stop.y}
                  r="7"
                  fill="#1F4B38"
                  stroke="#FFF"
                  strokeWidth="2.2"
                />
                <text
                  x={currentGuess.stop.x}
                  y={currentGuess.stop.y - 14}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="800"
                  fill="#111315"
                >
                  {currentGuess.stop.name}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Round Result Bar */}
      {currentGuess && !done && (
        <div className="min-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-enter">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#E8F1EC] text-[#1F4B38] text-xs font-bold">
                {currentGuess.label} +{currentGuess.points}
              </span>
              <span className="text-sm font-bold text-[#111315]">
                {currentGuess.stop.name} ({currentGuess.stop.region})
              </span>
            </div>
            <p className="text-xs text-[#52525B]">
              {currentGuess.stop.fact}{' '}
              <span className="font-mono-code font-semibold text-[#1F4B38]">
                ({currentGuess.stop.reference})
              </span>
            </p>
          </div>
          <button
            onClick={handleNext}
            className="px-5 py-2.5 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {idx + 1 < stops.length ? (
              <>
                Next Stop <ArrowRight className="w-3.5 h-3.5" />
              </>
            ) : (
              'Finish Journey'
            )}
          </button>
        </div>
      )}

      {/* Final Expedition Summary */}
      {done && (
        <div className="min-card p-6 text-center space-y-4 animate-enter">
          <Compass className="w-9 h-9 text-[#0284C7] mx-auto" />
          <div>
            <div className="micro-label">Journey Complete</div>
            <h2 className="text-2xl font-bold text-[#111315] mt-0.5">
              {totalScore} / 500 Accuracy
            </h2>
            <p className="text-xs text-[#6E7178] mt-1">
              +{Math.max(20, Math.round(totalScore / 4))} Talents added
              {totalScore >= 350 ? ' · 🗺️ Paul’s Compass Badge unlocked!' : ''}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {history.map((h) => (
              <span
                key={h.stop.id}
                className="px-3 py-1 rounded-full bg-[#F7F6F2] text-xs font-semibold inline-flex items-center gap-1"
              >
                <MapPin className="w-3 h-3 text-[#1F4B38]" /> {h.stop.name}: +{h.points}
              </span>
            ))}
          </div>
          <button
            onClick={restart}
            className="px-6 py-3 rounded-full bg-[#111315] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New 5-Stop Voyage
          </button>
        </div>
      )}
    </div>
  );
};
