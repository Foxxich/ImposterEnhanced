import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// base = "/nazwa-repozytorium/"
export default defineConfig({
  plugins: [react()],
  base: "/ImposterEnhanced/",
});
