import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Acesso } from "./Acesso";
import { Console } from "./Console";

const CHAVE_TOKEN = "anota.token";

const cliente = new QueryClient();

function lerToken(): string | null {
  return localStorage.getItem(CHAVE_TOKEN);
}

export default function App() {
  const [token, setToken] = useState<string | null>(lerToken);

  const guardar = (valor: string | null) => {
    if (valor === null) localStorage.removeItem(CHAVE_TOKEN);
    else localStorage.setItem(CHAVE_TOKEN, valor);
    setToken(valor);
  };

  if (token === null || token === "") return <Acesso aoEntrar={guardar} />;
  return (
    <QueryClientProvider client={cliente}>
      <Console token={token} sair={() => guardar(null)} />
    </QueryClientProvider>
  );
}
