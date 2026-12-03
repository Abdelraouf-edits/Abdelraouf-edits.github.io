import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Inter, self-hosted (variable weight; each script subset downloads only when used).
import "@fontsource-variable/inter/wght.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
