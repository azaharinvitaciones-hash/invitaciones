"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { getMessages } from "@/i18n";
import { lookupPassAction, registerAction, searchAction, statsAction, type Pass } from "./actions";

const t = getMessages().checkin;

/** Escáner del personal del salón: QR del pase → datos del grupo → registrar llegada. */
export function Scanner({ code, title }: { code: string; title: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const scanner = useRef<{ start: () => Promise<void>; stop: () => void; destroy: () => void } | null>(null);
  const [pass, setPass] = useState<Pass | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [people, setPeople] = useState(1);
  const [stats, setStats] = useState<{ arrived: number; confirmed: number } | null>(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Pass[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const busy = useRef(false);

  const refreshStats = useCallback(() => void statsAction(code).then(setStats), [code]);

  const show = useCallback((p: Pass | null) => {
    setPass(p);
    setNotFound(!p);
    setDone(null);
    if (p) setPeople(Math.max(1, Math.min((p.status === "confirmado" ? p.attending : p.seats) - p.arrived, p.seats - p.arrived)));
  }, []);

  useEffect(() => {
    refreshStats();
    let cancelled = false;
    void (async () => {
      const { default: QrScanner } = await import("qr-scanner");
      if (cancelled || !video.current) return;
      const s = new QrScanner(
        video.current,
        async (result) => {
          if (busy.current) return;
          busy.current = true;
          s.stop();
          show(await lookupPassAction(code, result.data));
        },
        { returnDetailedScanResult: true, highlightScanRegion: true, preferredCamera: "environment", maxScansPerSecond: 5 },
      );
      scanner.current = s;
      s.start().catch(() => setCameraError(true));
    })();
    return () => {
      cancelled = true;
      scanner.current?.destroy();
    };
  }, [code, show, refreshStats]);

  const next = () => {
    setPass(null);
    setNotFound(false);
    setDone(null);
    setResults([]);
    setQ("");
    busy.current = false;
    void scanner.current?.start().catch(() => setCameraError(true));
  };

  const remaining = pass ? pass.seats - pass.arrived : 0;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <header className="flex items-baseline justify-between">
        <p className="font-semibold">{title}</p>
        {stats && (
          <p className="text-sm text-neutral-300" aria-live="polite">
            {t.arrived(stats.arrived, stats.confirmed)}
          </p>
        )}
      </header>

      <div className={pass || notFound ? "hidden" : "space-y-3"}>
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-neutral-900">
          <video ref={video} className="size-full object-cover" muted playsInline />
        </div>
        <p className="text-center text-neutral-300">{cameraError ? t.cameraError : t.scan}</p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => setResults(await searchAction(code, q)));
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="h-12 flex-1 rounded-xl border border-neutral-700 bg-neutral-900 px-4 text-white"
          />
          <button className="h-12 rounded-xl bg-white px-4 font-semibold text-black">⌕</button>
        </form>
        {results.length > 0 && (
          <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
            {results.map((r) => (
              <li key={r.group_id}>
                <button
                  type="button"
                  className="flex w-full justify-between px-4 py-3 text-left"
                  onClick={() => {
                    busy.current = true;
                    scanner.current?.stop();
                    show(r);
                  }}
                >
                  <span>{r.display_name}</span>
                  <span className="text-neutral-400">
                    {r.arrived}/{r.status === "confirmado" ? r.attending : r.seats}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {notFound && (
        <div className="space-y-4 rounded-3xl bg-red-950 p-6 text-center" role="alert">
          <p className="text-xl">{t.notFound}</p>
          <button onClick={next} className="h-14 w-full rounded-2xl bg-white text-lg font-semibold text-black">
            {t.next}
          </button>
        </div>
      )}

      {pass && (
        <div className="space-y-4 rounded-3xl bg-neutral-900 p-6" aria-live="polite">
          <p className="text-3xl font-semibold">{pass.display_name}</p>
          <p className={pass.status === "confirmado" ? "text-green-400" : "text-amber-400"}>
            {pass.status === "confirmado" ? t.confirmed(pass.attending) : pass.status === "rechazado" ? t.declined : t.notConfirmed}
          </p>
          {pass.table && (
            <p className="text-2xl">
              {t.table} <strong>{pass.table}</strong>
            </p>
          )}
          {pass.arrived > 0 && <p className="text-neutral-300">{t.already(pass.arrived)}</p>}
          {pass.people && pass.people.length > 0 && <p className="text-sm text-neutral-400">{pass.people.join(" · ")}</p>}

          {done ? (
            <p className="rounded-2xl bg-green-900 p-4 text-center text-xl" role="status">
              ✓ {done}
            </p>
          ) : remaining <= 0 ? (
            <p className="rounded-2xl bg-neutral-800 p-4 text-center">{t.full}</p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span>{t.howMany}</span>
                <span className="flex items-center gap-3">
                  <button type="button" aria-label="Menos" onClick={() => setPeople((n) => Math.max(1, n - 1))} className="size-12 rounded-full bg-neutral-800 text-2xl">
                    −
                  </button>
                  <output className="w-8 text-center text-3xl tabular-nums">{people}</output>
                  <button type="button" aria-label="Más" onClick={() => setPeople((n) => Math.min(remaining, n + 1))} className="size-12 rounded-full bg-neutral-800 text-2xl">
                    +
                  </button>
                </span>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await registerAction(code, pass.group_id, people);
                    if (r.ok) {
                      setDone(t.registered);
                      setPass({ ...pass, arrived: pass.arrived + people });
                      refreshStats();
                    } else setDone(r.error === "CHECKIN_EXCEEDS_SEATS" ? t.exceeds : r.error ?? "Error");
                  })
                }
                className="h-16 w-full rounded-2xl bg-green-500 text-lg font-semibold text-black"
              >
                {t.register(people)}
              </button>
            </>
          )}
          <button onClick={next} className="h-14 w-full rounded-2xl bg-white text-lg font-semibold text-black">
            {t.next}
          </button>
        </div>
      )}
    </div>
  );
}
