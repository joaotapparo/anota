import { useEffect, useRef, useState } from "react";
import { REDUZ } from "./efeitos";
import { dois } from "./vista";

interface ContadorProps {
  kicker: string;
  titulo: string;
  abertas: number;
  total: number;
  atrasadas: number;
}

function useNumero(alvo: number): number {
  const [valor, setValor] = useState(alvo);
  const atual = useRef(alvo);
  useEffect(() => {
    if (REDUZ) {
      atual.current = alvo;
      setValor(alvo);
      return;
    }
    const de = atual.current;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - inicio) / 600);
      const v = Math.round(de + (alvo - de) * (1 - Math.pow(1 - p, 4)));
      atual.current = v;
      setValor(v);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo]);
  return valor;
}

export function Contador({ kicker, titulo, abertas, total, atrasadas }: ContadorProps) {
  const n = useNumero(abertas);
  const feitas = Math.max(0, total - abertas);
  const frac = total === 0 ? 0 : feitas / total;
  let d = "";
  for (let x = 0; x <= 440; x += 2) d += `${x === 0 ? "M" : "L"}${x} ${(40 + Math.sin((x / 440) * Math.PI * 2 * 9) * 22).toFixed(1)}`;
  const mx = frac * 440;
  const my = 40 + Math.sin((mx / 440) * Math.PI * 2 * 9) * 22;
  return (
    <header className="contador">
      <p className="mono kicker">{kicker}</p>
      <div className="contador-linha">
        <div className="contador-num">
          <b data-contador>{dois(n)}</b>
          <div className="mono contador-lado">
            <span className="contador-titulo">{titulo}</span>
            <span>{`abertas · de ${dois(total)}`}</span>
            {atrasadas > 0 && <span className="laranja">{`${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}`}</span>}
          </div>
        </div>
        <div className="onda-caixa">
          <svg className="onda" viewBox="0 0 440 80" preserveAspectRatio="none" aria-hidden="true">
            <path className="base" d={d} />
            <path className="feito" d={d} style={{ clipPath: `inset(0 ${(1 - frac) * 100}% 0 0)` }} />
            <circle className="marca" cx={mx} cy={my} r="5" />
          </svg>
          <div className="mono onda-eixo">
            <span>0</span>
            <span>{`${feitas} ${feitas === 1 ? "feita" : "feitas"}`}</span>
            <span>{total}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
