import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { api, ErroApi } from "./api";
import { REDUZ } from "./efeitos";
import { prancheta } from "./instrumentos/estrela";

export function Acesso({ aoEntrar }: { aoEntrar: (token: string) => void }) {
  const [token, setToken] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLLabelElement>(null);

  useLayoutEffect(() => {
    if (raiz.current === null) return;
    const fim = new AbortController();
    prancheta(raiz.current, fim.signal);
    return () => fim.abort();
  }, []);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    const valor = token.trim();
    if (valor === "" || ocupado) return;
    setOcupado(true);
    setErro("");
    try {
      await api.meta(valor);
      aoEntrar(valor);
    } catch (falha) {
      const recusado = falha instanceof ErroApi && falha.status === 401;
      setErro(recusado ? "token recusado pelo servidor" : "o servidor não respondeu. tente de novo");
      if (recusado && !REDUZ) campo.current?.animate([0, -8, 7, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 });
      setOcupado(false);
    }
  };

  return (
    <div className="acesso29" ref={raiz}>
      <canvas aria-hidden="true" />
      <p className="mono dia27">primeiro acesso neste navegador</p>
      <form id="fAcesso" onSubmit={(e) => void entrar(e)}>
        <h1>anota</h1>
        <p>Cole o seu token. Ele fica guardado só neste navegador.</p>
        <label className="pilula campo20" ref={campo}>
          <input type="password" autoComplete="off" spellCheck={false} aria-label="Token" placeholder="token" value={token} readOnly={ocupado} autoFocus onChange={(e) => setToken(e.target.value)} />
          <button type="submit" className="pilula-ic" aria-label="entrar" disabled={ocupado || token.trim() === ""}>
            →
          </button>
        </label>
        <p className="mono erro29" role="alert">
          {erro}
        </p>
      </form>
    </div>
  );
}
