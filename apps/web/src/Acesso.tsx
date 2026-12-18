import { useState, type FormEvent } from "react";
import { api, ErroApi } from "./api";
import { Camadas } from "./camadas";

export function Acesso({ aviso, aoEntrar }: { aviso?: string; aoEntrar: (token: string) => void }) {
  const [token, setToken] = useState("");
  const [erro, setErro] = useState(aviso ?? "");
  const [ocupado, setOcupado] = useState(false);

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
      setErro(falha instanceof ErroApi && falha.status === 401 ? "token recusado pelo servidor" : "o servidor não respondeu");
      setOcupado(false);
    }
  };

  return (
    <div className="acesso">
      <Camadas cortina={null} />
      <div className="acesso-caixa">
        <span className="acesso-marca">
          <i className="brand-quadrado" />
          ANOTA
        </span>
        <h1 className="acesso-titulo">
          acesso
          <span className="cursor-bloco" />
        </h1>
        <p className="acesso-texto">Cole o token da API. Ele fica guardado só neste navegador e é enviado em cada pedido.</p>
        <form className="acesso-form" onSubmit={(e) => void entrar(e)}>
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            aria-label="Token"
            placeholder="token"
            value={token}
            disabled={ocupado}
            autoFocus
            onChange={(e) => setToken(e.target.value)}
          />
          <button type="submit" className="btn principal" disabled={ocupado || token.trim() === ""}>
            entrar
          </button>
        </form>
        <p className="acesso-erro" role="alert">
          {erro}
        </p>
      </div>
    </div>
  );
}
