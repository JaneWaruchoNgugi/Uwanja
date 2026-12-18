"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { generateStage, NGANYA, type QualityPreset } from "@uwanja/game-sdk";
import { DEFAULT_LIVERY_ID } from "@uwanja/economy";
import { useAuth } from "@/features/auth/AuthProvider";
import { api } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { AudioManager } from "@/games/engine/AudioManager";
import { QUALITY, detectDevice, loadQualityPreference, recommendPreset, saveQualityPreference } from "@/games/engine/PerformanceManager";
import { NganyaRuntime } from "./runtime";
import { liveScore, submissionEvents } from "./systems/gameplay";
import { useKeyboardControls } from "./systems/input";
import { NganyaScene } from "./scenes/NganyaScene";
import { Hud } from "./hud/Hud";
import { TouchControls } from "./hud/TouchControls";
import { PauseMenu } from "./hud/PauseMenu";
import { Results, type RunResult } from "./hud/Results";

type Stage =
  | { kind: "loading"; message: string }
  | { kind: "error"; message: string }
  | { kind: "ready" }
  | { kind: "playing" }
  | { kind: "results"; submit: { status: "submitting" } | { status: "done"; result: RunResult } | { status: "error"; message: string } };

interface Session {
  sessionId: string;
  seed: number;
}

/** Full-screen Nganya Rush: one server session per run, remounted for "Race again". */
export default function NganyaRushGame() {
  const [runKey, setRunKey] = useState(0);
  return <NganyaRun key={runKey} onRestart={() => setRunKey((k) => k + 1)} />;
}

function NganyaRun({ onRestart }: { onRestart: () => void }) {
  const router = useRouter();
  const { user, profile, inventory, wallet } = useAuth();
  const [stage, setStage] = useState<Stage>({ kind: "loading", message: "Starting your run…" });
  const [rt, setRt] = useState<NganyaRuntime | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [preset, setPreset] = useState<QualityPreset>("medium");
  const [recommended, setRecommended] = useState<QualityPreset>("medium");
  const [touch, setTouch] = useState(false);
  const session = useRef<Session | null>(null);
  const started = useRef(false);

  const livery = inventory?.equipped?.liveries ?? DEFAULT_LIVERY_ID;

  // 1. Create the server session and build the stage from its seed.
  useEffect(() => {
    if (started.current || !user) return;
    started.current = true;
    (async () => {
      const device = detectDevice();
      const rec = recommendPreset(device);
      const chosen = loadQualityPreference() ?? rec;
      setRecommended(rec);
      setPreset(chosen);
      setTouch(window.matchMedia("(pointer: coarse)").matches);
      await document.fonts.ready;
      const s = await api<Session & { startedAt: number; expiresAt: number }>("/api/games/sessions", { body: { gameId: NGANYA.gameId } });
      session.current = { sessionId: s.sessionId, seed: s.seed };
      setRt(new NganyaRuntime(generateStage(s.seed), QUALITY[chosen], livery));
      setStage({ kind: "ready" });
    })().catch((e: unknown) => {
      started.current = false;
      setStage({ kind: "error", message: e instanceof Error ? e.message : "Could not start a run." });
    });
  }, [user, livery]);

  // Audio lives with the mounted view; React may hide this route (Activity), which runs cleanup.
  useEffect(() => {
    if (!rt) return;
    return () => {
      if (rt.phase === "running" || rt.phase === "countdown") rt.phase = "paused";
      rt.audio?.dispose();
      rt.audio = null;
    };
  }, [rt]);

  const ensureAudio = useCallback(async () => {
    if (!rt) return;
    if (!rt.audio) {
      rt.audio = new AudioManager(NGANYA.bpm);
      rt.audio.setMuted(muted);
    }
    await rt.audio.resume();
    rt.audio.startMusic();
    rt.audio.startEngine();
  }, [rt, muted]);

  const start = useCallback(async () => {
    if (!rt) return;
    await ensureAudio();
    rt.countdownEnds = performance.now() + 3000;
    rt.setPhase("countdown", performance.now());
    setStage({ kind: "playing" });
  }, [rt, ensureAudio]);

  const pause = useCallback(() => {
    if (!rt || (rt.phase !== "running" && rt.phase !== "countdown")) return;
    rt.setPhase("paused", performance.now());
    rt.audio?.suspend();
    setPaused(true);
  }, [rt]);

  const resume = useCallback(async () => {
    if (!rt || rt.phase !== "paused") return;
    await ensureAudio();
    // A paused countdown restarts the count; a race already under way resumes at once.
    if (rt.t > 0) {
      rt.setPhase("running", performance.now());
    } else {
      rt.countdownEnds = performance.now() + 3000;
      rt.setPhase("countdown", performance.now());
    }
    setPaused(false);
  }, [rt, ensureAudio]);

  const togglePause = useCallback(() => (paused ? void resume() : pause()), [paused, pause, resume]);
  const toggleMute = useCallback(() => {
    setMuted((m) => {
      rt?.audio?.setMuted(!m);
      return !m;
    });
  }, [rt]);

  useKeyboardControls(stage.kind === "playing" ? rt : null, { onPause: togglePause, onMute: toggleMute });

  // Auto-pause when the tab or window loses focus.
  useEffect(() => {
    if (stage.kind !== "playing") return;
    const onHide = () => document.hidden && pause();
    const onBlur = () => pause();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onBlur);
    };
  }, [stage.kind, pause]);

  const submit = useCallback(
    async (finished: boolean) => {
      if (!rt || !session.current) return;
      setStage({ kind: "results", submit: { status: "submitting" } });
      const body = {
        sessionId: session.current.sessionId,
        durationMs: Math.round(rt.t),
        distance: Math.round(Math.min(rt.car.distance, rt.layout.length) * 100) / 100,
        finished,
        clientScore: liveScore(rt.run, rt.car.distance).score,
        events: submissionEvents(rt.run),
      };
      try {
        const result = await api<RunResult>("/api/games/submit-score", { body });
        setStage({ kind: "results", submit: { status: "done", result } });
      } catch (e) {
        setStage({ kind: "results", submit: { status: "error", message: e instanceof Error ? e.message : "The server could not verify this run." } });
      }
    },
    [rt],
  );

  // Finish line → stop the car and submit.
  useEffect(() => {
    if (!rt) return;
    return rt.onFeedback((f) => {
      if (f.kind !== "finish") return;
      rt.setPhase("finished", performance.now());
      rt.input.throttle = 0;
      rt.audio?.stopEngine();
      window.setTimeout(() => void submit(true), 900);
    });
  }, [rt, submit]);

  const endRun = useCallback(() => {
    if (!rt) return;
    rt.setPhase("finished", performance.now());
    rt.audio?.stopEngine();
    setPaused(false);
    void submit(false);
  }, [rt, submit]);

  const changeQuality = useCallback(
    (p: QualityPreset) => {
      saveQualityPreference(p);
      setPreset(p);
      if (rt) rt.quality = QUALITY[p];
    },
    [rt],
  );

  const exit = useCallback(() => router.push("/games/nganya-rush"), [router]);
  const onCountdownDone = useCallback(() => {
    if (rt && rt.phase === "countdown") rt.setPhase("running", performance.now());
  }, [rt]);

  const player = user && profile ? { uid: user.uid, username: profile.username } : null;

  return (
    <div className="fixed inset-0 overflow-hidden bg-night text-ink" style={{ touchAction: "none" }} data-testid="nganya-game">
      {rt && <NganyaScene rt={rt} quality={QUALITY[preset]} paused={paused || stage.kind === "results"} player={player} onCountdownDone={onCountdownDone} />}
      {rt && stage.kind === "playing" && (
        <>
          <Hud rt={rt} muted={muted} onPause={pause} onToggleMute={toggleMute} touch={touch} wallet={wallet ? { shillings: wallet.shillings, kiboGems: wallet.kiboGems } : null} />
          {touch && !paused && <TouchControls rt={rt} />}
        </>
      )}
      {paused && (
        <PauseMenu
          preset={preset}
          recommended={recommended}
          muted={muted}
          canSubmit={(rt?.t ?? 0) > 5000}
          onResume={() => void resume()}
          onRestart={onRestart}
          onEndRun={endRun}
          onExit={exit}
          onQuality={changeQuality}
          onMute={toggleMute}
        />
      )}
      {stage.kind === "results" && <Results state={stage.submit} onRetrySubmit={() => void submit(rt?.run.finished ?? false)} onRaceAgain={onRestart} onExit={exit} />}
      {stage.kind === "loading" && <Overlay><Loader2 className="size-10 animate-spin text-volt" /><p className="mt-3 text-ink-muted">{stage.message}</p></Overlay>}
      {stage.kind === "error" && (
        <Overlay>
          <h1 className="font-display text-4xl font-bold">Can&apos;t start the race</h1>
          <p className="mt-2 max-w-sm text-ink-muted">{stage.message}</p>
          <div className="mt-5 flex gap-3">
            <Button size="lg" onClick={onRestart}>Try again</Button>
            <Button size="lg" variant="outline" onClick={exit}>Back</Button>
          </div>
        </Overlay>
      )}
      {stage.kind === "ready" && rt && <StartCard onStart={() => void start()} touch={touch} />}
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 flex flex-col items-center justify-center bg-night/85 p-6 text-center">{children}</div>;
}

function StartCard({ onStart, touch }: { onStart: () => void; touch: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-night via-night/60 to-transparent p-4 pb-10 sm:items-center sm:pb-4">
      <div className="panel-glow w-full max-w-md rounded-2xl bg-night/90 p-6 text-left backdrop-blur">
        <p className="font-display text-lg font-bold text-gold">Mlolongo → Kencom</p>
        <h1 className="font-display text-5xl leading-none font-bold italic">Nganya Rush</h1>
        <ul className="mt-4 space-y-1.5 text-sm text-ink-muted">
          <li>Grab Shilling coins and weave through traffic.</li>
          <li>Stop slowly in the yellow bay on the left lane: abiria walk over and board, and riders for that stage step off.</li>
          <li>Hoot on the beat as you approach each purple gate for combo.</li>
          <li>Hold drift through the orange zones. Drifts and perfect beats fill your nitro.</li>
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          {touch ? "Steer on the left; Accelerate, Brake, Drift and Hoot on the right; tap the nitro bottle to boost." : "Arrows or WASD to drive · Space to drift · H to hoot · N for nitro · Esc to pause"}
        </p>
        <Button ref={btn} size="lg" className="mt-5 w-full text-2xl" onClick={onStart} data-testid="start-race">
          <Play className="fill-current" /> Start engine
        </Button>
      </div>
    </div>
  );
}
