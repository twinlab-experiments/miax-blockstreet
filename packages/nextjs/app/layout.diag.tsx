import "@rainbow-me/rainbowkit/styles.css";

// Layout de diagnóstico: solo se usa con NEXT_PUBLIC_DIAG (pageExtensions ["diag.tsx"]).
export const metadata = { title: "Prueba de conexión" };

const DiagLayout = ({ children }: { children: React.ReactNode }) => (
  <html lang="es">
    <body style={{ margin: 0 }}>{children}</body>
  </html>
);

export default DiagLayout;
