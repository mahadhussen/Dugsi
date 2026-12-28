"use client";

import { useSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";

// The colours of the app's tokens (app/globals.css), which are not loaded here.
const CSS = `
html{color-scheme:light}
html[data-theme="dark"]{color-scheme:dark}
body{margin:0;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;font:19px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:#fff;color:#15211c}
h1{font:400 30px/1.2 Georgia,serif;margin:0}
p{margin:0}
div{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
button{min-height:58px;padding:0 20px;border-radius:14px;font-family:inherit;font-size:18px;font-weight:600;cursor:pointer;border:1px solid #0e5a44;background:#0e5a44;color:#fff}
button+button{background:transparent;color:inherit;border-color:rgba(21,33,28,.2)}
button:focus-visible{outline:3px solid #0e5a44;outline-offset:2px}
html[data-theme="dark"] body{background:#101815;color:#e9efeb}
html[data-theme="dark"] button{background:#187056;border-color:#187056}
html[data-theme="dark"] button+button{background:transparent;border-color:rgba(233,239,235,.2)}
html[data-theme="dark"] button:focus-visible{outline-color:#7cc7a8}
`;

// Root error boundary: catches errors thrown in the root layout itself. It
// replaces the whole document, so it cannot rely on the layout or global CSS
// and carries its own styles.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  const { lang, theme } = useSettings();
  return (
    <html lang={lang} data-theme={theme}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <style>{CSS}</style>
        <h1>{t("Något gick fel", "Something went wrong")}</h1>
        <p>{t("Det du har läst och dina inspelningar finns kvar. Försök igen eller ladda om sidan.", "Your progress and recordings are safe. Try again, or reload the page.")}</p>
        <div>
          <button onClick={reset}>{t("Försök igen", "Try again")}</button>
          <button onClick={() => location.reload()}>{t("Ladda om", "Reload")}</button>
        </div>
      </body>
    </html>
  );
}
