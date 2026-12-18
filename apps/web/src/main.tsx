import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const raiz = document.getElementById("raiz");
if (raiz !== null) createRoot(raiz).render(<App />);
