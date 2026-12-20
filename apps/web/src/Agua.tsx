import { useEffect, useRef } from "react";
import { litros, type Gole } from "./aguaVista";
import { REDUZ } from "./efeitos";

interface AguaProps {
  total: number;
  meta: number;
  goles: Gole[];
  porHora: number[];
  serie: number;
  agoraMin: number;
  aoBeber: (ml: number) => void;
  aoApagar: (id: string) => void;
  aoMeta: (ml: number) => void;
}

const METAS = [1500, 2000, 2500, 3000];

function useCapsula(nivel: number) {
  const caixa = useRef<HTMLButtonElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const alvo = useRef(nivel);
  alvo.current = nivel;
  const agito = useRef(0);

  useEffect(() => {
    const cap = caixa.current;
    const cv = tela.current;
    const ctx = cv?.getContext("2d");
    if (cap === null || cv === null || ctx === null || ctx === undefined) return;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let atual = 0;
    let vel = 0;
    let amp = 6;
    let inclina = 0;
    let inclinaAlvo = 0;
    let vivo = true;
    let t0 = performance.now();
    const bolhas = Array.from({ length: 24 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: 0.03 + Math.random() * 0.08 }));
    const ajustar = () => {
      W = cap.clientWidth;
      H = cap.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = W * dpr;
      cv.height = H * dpr;
    };
    const obs = new ResizeObserver(ajustar);
    obs.observe(cap);
    const mover = (e: PointerEvent) => {
      const b = cap.getBoundingClientRect();
      inclinaAlvo = ((e.clientX - b.left) / b.width - 0.5) * 40;
    };
    const sair = () => {
      inclinaAlvo = 0;
    };
    cap.addEventListener("pointermove", mover);
    cap.addEventListener("pointerleave", sair);
    const passo = (t: number) => {
      if (!vivo) return;
      requestAnimationFrame(passo);
      if (W === 0) return;
      const dt = Math.min(0.05, (t - t0) / 1000);
      t0 = t;
      if (agito.current > 0) {
        amp += agito.current;
        agito.current = 0;
      }
      vel += ((alvo.current - atual) * 40 - vel * 7) * dt;
      atual += vel * dt;
      amp += (6 - amp) * dt * 1.5;
      inclina += (inclinaAlvo - inclina) * dt * 4;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const base = H * (1 - Math.min(1.04, atual) * 0.92) - 6;
      const s = REDUZ ? 0 : t / 1000;
      const onda = (fase: number, a: number, f: number, c1: string, c2: string) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 3) ctx.lineTo(x, base + Math.sin(x * f + s * 2.2 + fase) * a + Math.sin(x * f * 2.3 - s * 1.4) * a * 0.35 + (x / W - 0.5) * inclina);
        ctx.lineTo(W, H);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, base - 20, 0, H);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        ctx.fillStyle = g;
        ctx.fill();
      };
      onda(1.7, amp * 0.8, 0.028, "rgba(120,150,255,.55)", "rgba(40,70,230,.55)");
      onda(0, amp, 0.022, "rgba(70,110,255,.92)", "rgba(20,40,170,.96)");
      ctx.fillStyle = "rgba(255,255,255,.55)";
      for (const b of bolhas) {
        b.y -= b.v * dt;
        if (b.y < 0) {
          b.y = 1;
          b.x = Math.random();
        }
        const y = base + (H - base) * b.y;
        if (y > base + 6) {
          ctx.beginPath();
          ctx.arc(b.x * W + Math.sin(s * 2 + b.y * 10) * 4, y, b.r, 0, 6.29);
          ctx.fill();
        }
      }
    };
    requestAnimationFrame(passo);
    return () => {
      vivo = false;
      obs.disconnect();
      cap.removeEventListener("pointermove", mover);
      cap.removeEventListener("pointerleave", sair);
    };
  }, []);

  return { caixa, tela, agitar: () => (agito.current = 14) };
}

export function Agua({ total, meta, goles, porHora, serie, agoraMin, aoBeber, aoApagar, aoMeta }: AguaProps) {
  const capsula = useCapsula(total / Math.max(1, meta));
  const beber = (ml: number) => {
    capsula.agitar();
    aoBeber(ml);
  };
  const tracos = 60;
  const acesos = Math.min(tracos, Math.round((total / Math.max(1, meta)) * tracos));
  const de = 6;
  const ate = 23;
  const max = Math.max(500, ...porHora);
  const pontos = Array.from({ length: ate - de + 1 }, (_, k) => {
    const h = de + k;
    const x = (k / (ate - de)) * 560;
    const y = 140 - ((porHora[h] ?? 0) / max) * 120;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const agoraX = Math.max(0, Math.min(560, ((agoraMin / 60 - de) / (ate - de)) * 560));
  const ultimo = goles[goles.length - 1];

  return (
    <div className="corpo-agua">
      <p className="mono kicker" data-entra>
        água · hoje · {serie > 0 ? `${serie} ${serie === 1 ? "dia" : "dias"} na meta` : "comece a série hoje"}
      </p>
      <div className="agua-topo">
        <div>
          <div className="gigante-linha">
            <b className="gigante" data-agua-total>
              {litros(total)}
            </b>
            <span className="mono gigante-lado">
              <span>litros</span>
              <span>{`de ${litros(meta)}`}</span>
            </span>
          </div>
          <div className="tracejado" aria-hidden="true">
            {Array.from({ length: tracos }, (_, k) => (
              <i key={k} className={k < acesos ? "on" : ""} />
            ))}
          </div>
          <div className="mono tracejado-eixo">
            <span>0</span>
            <span>{`${goles.length} ${goles.length === 1 ? "registro" : "registros"}`}</span>
            <span>{`meta ${litros(meta)}`}</span>
          </div>
        </div>
        <button type="button" className="capsula" ref={capsula.caixa} aria-label="Beber 250 ml" onClick={() => beber(250)}>
          <canvas ref={capsula.tela} />
          <span className="capsula-brilho" />
        </button>
      </div>
      <div className="grafico">
        <svg viewBox="0 0 560 150" preserveAspectRatio="none" aria-hidden="true">
          <polyline className="g-linha" points={pontos.join(" ")} />
          <polygon className="g-area" points={`0,150 ${pontos.join(" ")} 560,150`} />
          <line className="g-agora" x1={agoraX} x2={agoraX} y1="0" y2="150" />
        </svg>
        <div className="mono grafico-eixo">
          <span>06:00</span>
          <span>10:00</span>
          <span>14:00</span>
          <span>18:00</span>
          <span>23:00</span>
        </div>
      </div>
      <div className="agua-acoes">
        <button type="button" className="pilula-acao" onClick={() => beber(250)}>
          <span className="pilula-ic">+</span>
          <span>250 ml</span>
          <span className="mono pilula-hora">{ultimo === undefined ? "primeiro copo" : `último ${ultimo.hora}`}</span>
        </button>
        <button type="button" className="circulo" onClick={() => beber(500)}>
          +500
        </button>
        <button type="button" className="circulo" onClick={() => beber(150)}>
          +150
        </button>
      </div>
      <div className="agua-rodape">
        <div className="goles">
          {goles
            .toReversed()
            .slice(0, 6)
            .map((g) => (
              <span key={g.id} className="gole">
                <b>{g.hora}</b>
                <span>{`${g.ml} ml`}</span>
                <button type="button" aria-label={`Apagar ${g.ml} ml das ${g.hora}`} onClick={() => aoApagar(g.id)}>
                  ×
                </button>
              </span>
            ))}
        </div>
        <div className="metas-agua">
          <span className="mono">meta</span>
          {METAS.map((m) => (
            <button key={m} type="button" className={`chip${m === meta ? " is-on" : ""}`} onClick={() => aoMeta(m)}>
              {litros(m).replace(/0$/, "")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
