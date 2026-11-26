import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  FastForward,
  Pause,
  Play,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ClubCrest } from '../components/ClubCrest';
import { simulateMatchFull, SimulatedMatchOutcome } from '../engine/matchEngine';
import { FORMATIONS, PLAY_STYLES } from '../engine/tactics';
import {
  CareerState,
  FormationId,
  MatchEvent,
  MatchFixture,
  PlayStyleId,
} from '../types/game';
import { soundFX } from '../utils/sound';

interface MatchSimScreenProps {
  career: CareerState;
  fixture: MatchFixture;
  onUpdateUserTactics: (formation: FormationId, playStyle: PlayStyleId, lineupIds: string[], benchIds: string[]) => void;
  onFinishMatch: (outcome: SimulatedMatchOutcome) => void;
}

interface SimPlayerDot {
  id: string;
  side: 'HOME' | 'AWAY';
  shirtNumber: number;
  isGK: boolean;
  x: number; // 0..100
  y: number; // 0..100
  baseX: number;
  baseY: number;
  redCarded: boolean;
}

export const MatchSimScreen: React.FC<MatchSimScreenProps> = ({
  career,
  fixture,
  onUpdateUserTactics,
  onFinishMatch,
}) => {
  const homeClub = career.clubs[fixture.homeClubId];
  const awayClub = career.clubs[fixture.awayClubId];
  const isUserHome = fixture.homeClubId === career.userClubId;
  const userClub = isUserHome ? homeClub : awayClub;

  const isKnockout = fixture.competitionType !== 'LEAGUE' && fixture.round >= 9;

  // Compute deterministic-from-tactics simulation outcome on mount
  const [outcome, setOutcome] = useState<SimulatedMatchOutcome>(() =>
    simulateMatchFull(fixture, homeClub, awayClub, career.players, isKnockout)
  );

  const [minute, setMinute] = useState<number>(1);
  const [phase, setPhase] = useState<'PRE' | 'FIRST_HALF' | 'HALFTIME' | 'SECOND_HALF' | 'FULLTIME'>('FIRST_HALF');
  const [paused, setPaused] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);
  const [activeKeyEvent, setActiveKeyEvent] = useState<MatchEvent | null>(null);
  const [muted, setMuted] = useState<boolean>(soundFX.muted);
  const [showTacticsDrawer, setShowTacticsDrawer] = useState<boolean>(false);
  const [subsUsed, setSubsUsed] = useState<number>(0);
  const [subOutId, setSubOutId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const turfImgRef = useRef<HTMLImageElement | null>(null);
  const keyTimeoutRef = useRef<number | null>(null);

  // Live animated coordinates state inside ref for 60fps Canvas loop
  const animStateRef = useRef<{
    ballX: number;
    ballY: number;
    targetBallX: number;
    targetBallY: number;
    passTrail: { x1: number; y1: number; x2: number; y2: number; alpha: number; color: string } | null;
    flashText: string | null;
    flashAlpha: number;
    dots: SimPlayerDot[];
    possessionSide: 'HOME' | 'AWAY';
  }>({
    ballX: 50,
    ballY: 50,
    targetBallX: 50,
    targetBallY: 50,
    passTrail: null,
    flashText: null,
    flashAlpha: 0,
    dots: [],
    possessionSide: 'HOME',
  });

  // Load pitch turf texture once
  useEffect(() => {
    const img = new Image();
    img.src = '/src/assets/images/pitch_turf_texture_1795716741963.jpg';
    img.onload = () => {
      turfImgRef.current = img;
    };
    soundFX.playWhistle();
    return () => {
      if (keyTimeoutRef.current) window.clearTimeout(keyTimeoutRef.current);
    };
  }, []);

  // Build 22 player dots whenever tactics change
  useEffect(() => {
    const mapClubDots = (club: typeof homeClub, side: 'HOME' | 'AWAY'): SimPlayerDot[] => {
      const formSlots = FORMATIONS[club.tactics.formation].slots;
      return club.tactics.lineupIds.slice(0, 11).map((pid, idx) => {
        const p = career.players[pid];
        const coord = club.tactics.customSlots[idx] || formSlots[idx]?.coord || { x: 50, y: 50 };
        // Convert vertical coord (y=90 GK -> y=15 FWD) to horizontal pitch:
        // HOME attacks Left -> Right (x=8 GK -> x=82 FWD)
        // AWAY attacks Right -> Left (x=92 GK -> x=18 FWD)
        const depth = (100 - coord.y) / 100; // 0.10 for GK .. 0.85 for FWD
        const baseX = side === 'HOME' ? 6 + depth * 82 : 94 - depth * 82;
        const baseY = side === 'HOME' ? coord.x : 100 - coord.x;
        return {
          id: pid,
          side,
          shirtNumber: p?.shirtNumber || idx + 1,
          isGK: idx === 0,
          x: baseX,
          y: baseY,
          baseX,
          baseY,
          redCarded: false,
        };
      });
    };

    animStateRef.current.dots = [
      ...mapClubDots(homeClub, 'HOME'),
      ...mapClubDots(awayClub, 'AWAY'),
    ];
  }, [homeClub, awayClub, career.players]);

  const eventsUpToMinute = useMemo(
    () => outcome.events.filter((e) => e.minute <= minute),
    [outcome.events, minute]
  );

  const liveScore = useMemo(() => {
    let h = 0;
    let a = 0;
    for (const ev of eventsUpToMinute) {
      if (ev.type === 'GOAL') {
        if (ev.teamSide === 'HOME') h++;
        else if (ev.teamSide === 'AWAY') a++;
      }
    }
    return { home: h, away: a };
  }, [eventsUpToMinute]);

  // Minute progression loop: fast-forwards normal minutes, slows down for Key Moments!
  useEffect(() => {
    if (paused || phase === 'HALFTIME' || phase === 'FULLTIME' || activeKeyEvent) return;

    const msPerMinute = speed === 4 ? 95 : speed === 2 ? 210 : 420;
    const timer = window.setInterval(() => {
      setMinute((prev) => {
        const nextMin = prev + 1;

        // Check events at nextMin
        const minEvents = outcome.events.filter((e) => e.minute === nextMin);
        const keyEv = minEvents.find((e) => e.isKeyMoment);

        // Normal background pass movement
        const st = animStateRef.current;
        if (!keyEv) {
          st.possessionSide = Math.random() * 100 < outcome.stats.homePossession ? 'HOME' : 'AWAY';
          const sideDots = st.dots.filter((d) => d.side === st.possessionSide && !d.isGK && !d.redCarded);
          const targetDot = sideDots[Math.floor(Math.random() * sideDots.length)];
          if (targetDot) {
            st.passTrail = {
              x1: st.ballX,
              y1: st.ballY,
              x2: targetDot.x,
              y2: targetDot.y,
              alpha: 0.7,
              color: 'rgba(255,255,255,0.55)',
            };
            st.targetBallX = targetDot.x;
            st.targetBallY = targetDot.y;
          }
        } else {
          // Trigger Key Moment Animation!
          setActiveKeyEvent(keyEv);
          st.possessionSide = keyEv.teamSide === 'AWAY' ? 'AWAY' : 'HOME';

          const actorDot = st.dots.find((d) => d.id === keyEv.playerId);
          const assistDot = keyEv.assistPlayerId ? st.dots.find((d) => d.id === keyEv.assistPlayerId) : null;
          const goalX = keyEv.teamSide === 'HOME' ? 98 : 2;
          const goalY = 50;

          if (keyEv.type === 'GOAL') {
            soundFX.playGoal();
            if (assistDot && actorDot) {
              st.passTrail = {
                x1: assistDot.x,
                y1: assistDot.y,
                x2: actorDot.x,
                y2: actorDot.y,
                alpha: 1,
                color: '#34D399',
              };
            }
            st.targetBallX = goalX;
            st.targetBallY = goalY;
            st.flashText = 'GOOOL!';
            st.flashAlpha = 1;
          } else if (keyEv.type === 'SAVE') {
            soundFX.playKick();
            st.targetBallX = keyEv.teamSide === 'HOME' ? 94 : 6;
            st.targetBallY = 48;
            if (actorDot) {
              st.passTrail = {
                x1: actorDot.x,
                y1: actorDot.y,
                x2: st.targetBallX,
                y2: st.targetBallY,
                alpha: 1,
                color: '#38BDF8',
              };
            }
            st.flashText = 'KURTARIŞ!';
            st.flashAlpha = 0.9;
          } else if (keyEv.type === 'WOODWORK' || keyEv.type === 'MISS') {
            soundFX.playKick();
            st.targetBallX = keyEv.teamSide === 'HOME' ? 97 : 3;
            st.targetBallY = keyEv.type === 'WOODWORK' ? 43 : 33;
            st.flashText = keyEv.type === 'WOODWORK' ? 'DİREK!' : 'AUT';
            st.flashAlpha = 0.85;
          } else if (keyEv.type === 'RED_CARD') {
            soundFX.playCard();
            if (actorDot) actorDot.redCarded = true;
            st.flashText = 'KIRMIZI KART';
            st.flashAlpha = 0.95;
          } else if (keyEv.type === 'INJURY') {
            soundFX.playWhistle();
            st.flashText = 'SAKATLIK';
            st.flashAlpha = 0.85;
          } else if (keyEv.type === 'TACKLE') {
            st.targetBallX = keyEv.pitchX || 50;
            st.targetBallY = keyEv.pitchY || 50;
            st.flashText = 'KRİTİK MÜDAHALE';
            st.flashAlpha = 0.8;
          }

          keyTimeoutRef.current = window.setTimeout(() => {
            setActiveKeyEvent(null);
          }, 2300);
        }

        if (nextMin === 45 && phase === 'FIRST_HALF') {
          setPhase('HALFTIME');
          soundFX.playWhistle();
          return 45;
        }
        if (nextMin >= 90) {
          setPhase('FULLTIME');
          soundFX.playWhistle();
          return 90;
        }
        return nextMin;
      });
    }, msPerMinute);

    return () => window.clearInterval(timer);
  }, [paused, phase, speed, activeKeyEvent, outcome]);

  // 60fps 2D Top-Down Canvas Renderer
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const st = animStateRef.current;

          // Smooth ball movement
          st.ballX += (st.targetBallX - st.ballX) * 0.14;
          st.ballY += (st.targetBallY - st.ballY) * 0.14;
          if (st.passTrail) {
            st.passTrail.alpha *= 0.94;
            if (st.passTrail.alpha < 0.05) st.passTrail = null;
          }
          if (st.flashAlpha > 0) {
            st.flashAlpha = Math.max(0, st.flashAlpha - 0.016);
          }

          // Update 22 players tactically relative to ball & possession
          const shiftX = (st.ballX - 50) * 0.28 + (st.possessionSide === 'HOME' ? 4 : -4);
          const shiftY = (st.ballY - 50) * 0.16;

          st.dots.forEach((d, idx) => {
            if (d.redCarded) return;
            let tx = d.baseX;
            let ty = d.baseY;
            if (d.isGK) {
              tx = d.side === 'HOME' ? 4.5 : 95.5;
              ty = 50 + (st.ballY - 50) * 0.22;
            } else {
              const tacticalPush = d.side === st.possessionSide ? (d.side === 'HOME' ? 6 : -6) : (d.side === 'HOME' ? -4 : 4);
              const wave = Math.sin(Date.now() * 0.002 + idx) * 1.4;
              tx = Math.max(8, Math.min(92, d.baseX + shiftX + tacticalPush + wave));
              ty = Math.max(8, Math.min(92, d.baseY + shiftY + Math.cos(Date.now() * 0.002 + idx) * 1.2));
            }
            d.x += (tx - d.x) * 0.08;
            d.y += (ty - d.y) * 0.08;
          });

          // 1. Draw Turf Background
          if (turfImgRef.current) {
            ctx.drawImage(turfImgRef.current, 0, 0, w, h);
            ctx.fillStyle = 'rgba(6, 30, 18, 0.22)';
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.fillStyle = '#0F5132';
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 10; i++) {
              ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
              ctx.fillRect((w / 10) * i, 0, w / 10, h);
            }
          }

          // 2. Crisp Pitch Markings
          const px = (x: number) => (x / 100) * w;
          const py = (y: number) => (y / 100) * h;

          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2;
          // Outer boundary
          ctx.strokeRect(px(3), py(5), px(94), py(90));
          // Halfway line & center circle
          ctx.beginPath();
          ctx.moveTo(px(50), py(5));
          ctx.lineTo(px(50), py(95));
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px(50), py(50), py(14), 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(px(50), py(50), 3, 0, Math.PI * 2);
          ctx.fill();

          // Left & Right Penalty Boxes
          ctx.strokeRect(px(3), py(22), px(14), py(56));
          ctx.strokeRect(px(3), py(36), px(5.5), py(28));
          ctx.strokeRect(px(83), py(22), px(14), py(56));
          ctx.strokeRect(px(91.5), py(36), px(5.5), py(28));

          // Goals
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(px(1.2), py(41), px(1.8), py(18));
          ctx.fillRect(px(97), py(41), px(1.8), py(18));

          // 3. Pass/Shot Trail
          if (st.passTrail) {
            ctx.save();
            ctx.strokeStyle = st.passTrail.color;
            ctx.globalAlpha = st.passTrail.alpha;
            ctx.lineWidth = 3;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(px(st.passTrail.x1), py(st.passTrail.y1));
            ctx.lineTo(px(st.passTrail.x2), py(st.passTrail.y2));
            ctx.stroke();
            ctx.restore();
          }

          // 4. Draw 22 Players
          st.dots.forEach((d) => {
            if (d.redCarded) return;
            const cx = px(d.x);
            const cy = py(d.y);
            const col =
              d.side === 'HOME'
                ? d.isGK
                  ? '#F59E0B'
                  : homeClub.colors.primary
                : d.isGK
                  ? '#38BDF8'
                  : awayClub.colors.primary === homeClub.colors.primary
                    ? awayClub.colors.secondary
                    : awayClub.colors.primary;

            // Shadow
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.arc(cx + 1.5, cy + 2, 10.5, 0, Math.PI * 2);
            ctx.fill();

            // Player circle
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(cx, cy, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Shirt Number
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 9px JetBrains Mono, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(d.shirtNumber), cx, cy + 0.5);
          });

          // 5. Draw Ball
          const bx = px(st.ballX);
          const by = py(st.ballY);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.arc(bx + 2, by + 2, 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // 6. Key Moment Broadcast Banner Overlay
          if (st.flashText && st.flashAlpha > 0.05) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, st.flashAlpha);
            ctx.fillStyle = 'rgba(7, 14, 28, 0.85)';
            const bw = 220;
            const bh = 42;
            ctx.beginPath();
            ctx.roundRect(w / 2 - bw / 2, h / 2 - bh / 2, bw, bh, 12);
            ctx.fill();
            ctx.strokeStyle = '#10B981';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = '800 18px Outfit, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(st.flashText, w / 2, h / 2 + 1);
            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [homeClub.colors, awayClub.colors]);

  const handleSkipToEnd = () => {
    if (keyTimeoutRef.current) window.clearTimeout(keyTimeoutRef.current);
    setActiveKeyEvent(null);
    setMinute(90);
    setPhase('FULLTIME');
    soundFX.playWhistle();
  };

  const handleToggleMute = () => {
    soundFX.muted = !soundFX.muted;
    setMuted(soundFX.muted);
  };

  const handleMakeSub = (benchId: string) => {
    if (!subOutId || subsUsed >= 5) return;
    const nextLineup = userClub.tactics.lineupIds.map((id) => (id === subOutId ? benchId : id));
    const nextBench = userClub.tactics.benchIds.map((id) => (id === benchId ? subOutId : id));
    onUpdateUserTactics(userClub.tactics.formation, userClub.tactics.playStyle, nextLineup, nextBench);
    setSubsUsed((s) => s + 1);
    setSubOutId(null);

    // Log substitution event cleanly
    const pIn = career.players[benchId];
    const pOut = career.players[subOutId];
    if (pIn && pOut) {
      const subEvent: MatchEvent = {
        id: `sub_${Date.now()}`,
        minute,
        type: 'SUBSTITUTION',
        teamSide: isUserHome ? 'HOME' : 'AWAY',
        description: `OYUNCU DEĞİŞİKLİĞİ (${userClub.shortName}): ${pOut.lastName} çıktı, ${pIn.lastName} oyuna girdi.`,
        isKeyMoment: false,
      };
      setOutcome((prev) => ({
        ...prev,
        events: [...prev.events, subEvent].sort((a, b) => a.minute - b.minute),
      }));
    }
  };

  const motmPlayer = outcome.playerRatings.find((r) => r.playerId === outcome.motmPlayerId);

  return (
    <div className="min-h-screen bg-[#070E1C] text-slate-100 p-3 sm:p-5 max-w-5xl mx-auto space-y-4">
      {/* Broadcast Scorebug HUD */}
      <div className="rounded-2xl bg-[#0B1528] border border-slate-800 p-3.5 sm:p-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <ClubCrest colors={homeClub.colors} shortName={homeClub.shortName} size={38} />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base text-white truncate">{homeClub.name}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {homeClub.tactics.formation} · {PLAY_STYLES[homeClub.tactics.playStyle].name}
            </div>
          </div>
        </div>

        <div className="px-4 py-1.5 rounded-xl bg-[#070E1C] border border-slate-800 text-center shrink-0">
          <div className="font-mono font-extrabold text-2xl sm:text-3xl text-white tabular-nums tracking-tight">
            {liveScore.home} - {liveScore.away}
          </div>
          <div className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
            {phase === 'HALFTIME' ? 'DEVRE ARASI' : phase === 'FULLTIME' ? 'MAÇ SONU' : `${minute}'`}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 min-w-0 flex-1 text-right">
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-base text-white truncate">{awayClub.name}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {awayClub.tactics.formation} · {PLAY_STYLES[awayClub.tactics.playStyle].name}
            </div>
          </div>
          <ClubCrest colors={awayClub.colors} shortName={awayClub.shortName} size={38} />
        </div>
      </div>

      {/* 2D Top-Down Pitch Canvas */}
      <div className="relative rounded-2xl overflow-hidden border border-emerald-500/30 shadow-2xl bg-[#0B1528]">
        <canvas
          ref={canvasRef}
          width={840}
          height={520}
          className="w-full h-auto block"
        />

        {/* Halftime Overlay Banner */}
        {phase === 'HALFTIME' && (
          <div className="absolute inset-0 bg-[#070E1C]/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="font-display text-2xl font-extrabold text-white">İlk Yarı Sona Erdi</div>
            <div className="text-sm text-slate-300">
              {homeClub.name} {liveScore.home} - {liveScore.away} {awayClub.name}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setShowTacticsDrawer(true)}
                className="h-11 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-2"
              >
                <Sliders className="w-4 h-4" />
                <span>Taktik & Değişiklik</span>
              </button>
              <button
                onClick={() => setPhase('SECOND_HALF')}
                className="h-11 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>2. Yarıyı Başlat</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Key Moment Banner */}
      {activeKeyEvent && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs sm:text-sm text-emerald-100 font-medium flex items-center gap-3">
          <span className="font-mono font-bold text-emerald-400 shrink-0">{activeKeyEvent.minute}'</span>
          <span>{activeKeyEvent.description}</span>
        </div>
      )}

      {/* Match Control Bar */}
      {phase !== 'FULLTIME' && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#0B1528] border border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPaused((p) => !p)}
              className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              <span>{paused ? 'Devam' : 'Duraklat'}</span>
            </button>

            <div className="flex items-center bg-[#070E1C] rounded-xl p-1 border border-slate-800">
              {([1, 2, 4] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeed(sp)}
                  className={`px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-colors ${
                    speed === sp ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <button
              onClick={handleToggleMute}
              className="h-10 w-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
              aria-label="Ses"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowTacticsDrawer((v) => !v)}
              className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>Taktik / Yedek ({5 - subsUsed})</span>
            </button>
            <button
              onClick={handleSkipToEnd}
              className="h-10 px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <FastForward className="w-4 h-4" />
              <span>Maçı Bitir</span>
            </button>
          </div>
        </div>
      )}

      {/* Live Tactics & Substitutions Drawer */}
      {showTacticsDrawer && phase !== 'FULLTIME' && (
        <div className="rounded-2xl bg-[#0B1528] border border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-white">Canlı Taktik ve Oyuncu Değişikliği</h3>
            <button onClick={() => setShowTacticsDrawer(false)} className="text-xs text-slate-400 hover:text-white">
              Kapat
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Diziliş</label>
              <select
                value={userClub.tactics.formation}
                onChange={(e) =>
                  onUpdateUserTactics(
                    e.target.value as FormationId,
                    userClub.tactics.playStyle,
                    userClub.tactics.lineupIds,
                    userClub.tactics.benchIds
                  )
                }
                className="w-full h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
              >
                {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Oyun Stili</label>
              <select
                value={userClub.tactics.playStyle}
                onChange={(e) =>
                  onUpdateUserTactics(
                    userClub.tactics.formation,
                    e.target.value as PlayStyleId,
                    userClub.tactics.lineupIds,
                    userClub.tactics.benchIds
                  )
                }
                className="w-full h-10 px-3 rounded-xl bg-[#070E1C] border border-slate-700 text-xs text-white"
              >
                {(Object.keys(PLAY_STYLES) as PlayStyleId[]).map((s) => (
                  <option key={s} value={s}>{PLAY_STYLES[s].name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="text-slate-400 font-semibold">1. Çıkacak Oyuncuyu Seç (İlk 11)</div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {userClub.tactics.lineupIds.map((pid) => {
                  const p = career.players[pid];
                  if (!p) return null;
                  return (
                    <button
                      key={pid}
                      onClick={() => setSubOutId(pid)}
                      className={`w-full px-3 py-2 rounded-lg text-left flex justify-between border ${
                        subOutId === pid
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                          : 'bg-[#070E1C] border-slate-800 text-slate-200'
                      }`}
                    >
                      <span>{p.position} · {p.lastName}</span>
                      <span className="font-mono">{p.overall}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-slate-400 font-semibold">2. Girecek Oyuncuyu Seç (Yedekler)</div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {userClub.tactics.benchIds.map((pid) => {
                  const p = career.players[pid];
                  if (!p) return null;
                  return (
                    <button
                      key={pid}
                      disabled={!subOutId || subsUsed >= 5}
                      onClick={() => handleMakeSub(pid)}
                      className="w-full px-3 py-2 rounded-lg text-left flex justify-between bg-[#070E1C] border border-slate-800 hover:border-emerald-500/40 disabled:opacity-50 text-slate-200"
                    >
                      <span>{p.position} · {p.lastName}</span>
                      <span className="font-mono text-emerald-400">{p.overall}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Commentary Feed OR Fulltime Stats & Ratings */}
      {phase !== 'FULLTIME' ? (
        <div className="rounded-2xl bg-[#0B1528] border border-slate-800 p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-300">Canlı Maç Anlatımı</div>
          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
            {[...eventsUpToMinute].reverse().map((ev) => (
              <div
                key={ev.id}
                className={`p-2.5 rounded-xl text-xs flex items-start gap-2.5 ${
                  ev.type === 'GOAL'
                    ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-100'
                    : ev.type === 'RED_CARD' || ev.type === 'INJURY'
                      ? 'bg-rose-500/15 border border-rose-500/30 text-rose-200'
                      : 'bg-[#070E1C] border border-slate-800/70 text-slate-300'
                }`}
              >
                <span className="font-mono font-bold text-emerald-400 w-7 shrink-0 tabular-nums">{ev.minute}'</span>
                <span>{ev.description}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Post-Match Stats & MOTM */}
          <div className="rounded-2xl bg-[#0B1528] border border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">Maç İstatistikleri</h2>
                {outcome.penaltiesWinnerId && (
                  <p className="text-xs text-emerald-400 mt-0.5">
                    Penaltılarla Tur Atlayan: {career.clubs[outcome.penaltiesWinnerId]?.name}
                  </p>
                )}
              </div>

              {motmPlayer && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-amber-200 font-semibold">
                    Maçın Oyuncusu: {motmPlayer.name} ({motmPlayer.rating})
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Topla Oynama', h: `%${outcome.stats.homePossession}`, a: `%${outcome.stats.awayPossession}` },
                { label: 'Toplam Şut', h: outcome.stats.homeShots, a: outcome.stats.awayShots },
                { label: 'İsabetli Şut', h: outcome.stats.homeShotsOnTarget, a: outcome.stats.awayShotsOnTarget },
                { label: 'Beklenen Gol (xG)', h: outcome.stats.homeXG, a: outcome.stats.awayXG },
                { label: 'Korner', h: outcome.stats.homeCorners, a: outcome.stats.awayCorners },
                { label: 'Faul', h: outcome.stats.homeFouls, a: outcome.stats.awayFouls },
                { label: 'Sarı Kart', h: outcome.stats.homeYellowCards, a: outcome.stats.awayYellowCards },
                { label: 'Kırmızı Kart', h: outcome.stats.homeRedCards, a: outcome.stats.awayRedCards },
              ].map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-3 items-center py-1.5 border-b border-slate-800/70 last:border-0"
                >
                  <div className="font-mono font-bold text-white tabular-nums">{row.h}</div>
                  <div className="text-center text-slate-400">{row.label}</div>
                  <div className="font-mono font-bold text-white text-right tabular-nums">{row.a}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Player Ratings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { club: homeClub, list: outcome.playerRatings.filter((r) => r.clubId === homeClub.id) },
              { club: awayClub, list: outcome.playerRatings.filter((r) => r.clubId === awayClub.id) },
            ].map((side) => (
              <div key={side.club.id} className="rounded-2xl bg-[#0B1528] border border-slate-800 p-4 space-y-2">
                <div className="font-display font-bold text-sm text-white mb-2">{side.club.name} · Oyuncu Puanları</div>
                <div className="space-y-1.5">
                  {side.list.map((pr) => (
                    <div
                      key={pr.playerId}
                      className="flex items-center justify-between text-xs py-1 border-b border-slate-800/60 last:border-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-slate-500 w-7 shrink-0">{pr.position}</span>
                        <span className="text-slate-200 truncate">{pr.name}</span>
                        {pr.goals > 0 && <span className="text-emerald-400 font-bold">⚽{pr.goals}</span>}
                        {pr.assists > 0 && <span className="text-sky-400 font-bold">🅰{pr.assists}</span>}
                        {pr.yellowCard && <span className="text-amber-400">🟨</span>}
                        {pr.redCard && <span className="text-rose-500">🟥</span>}
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums px-2 py-0.5 rounded ${
                          pr.rating >= 7.5
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : pr.rating >= 6.5
                              ? 'bg-slate-800 text-white'
                              : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {pr.rating.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={() => onFinishMatch(outcome)}
            className="w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm shadow-lg transition-colors"
          >
            Maçı Tamamla ve Kulübe Dön
          </button>
        </div>
      )}
    </div>
  );
};
