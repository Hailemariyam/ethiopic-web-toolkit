import { getKeyboardLayouts } from "@ethiopic/keyboard";
import { useEthiopicKeyboard, useEthiopicLanguage, useTypographyStylesheet } from "@ethiopic/react";
import { countGraphemes, splitWords } from "@ethiopic/text-utils";
import { createTypography, TYPOGRAPHY_PRESETS } from "@ethiopic/typography";
import { useMemo, useState } from "react";

const layouts = getKeyboardLayouts().list();

export function App() {
  const [preset, setPreset] = useState("general-web");
  // A new typography only when the preset changes, so the stylesheet isn't rebuilt each render.
  const typography = useMemo(() => createTypography({ preset }), [preset]);
  useTypographyStylesheet(typography);

  const { tag, setLanguage } = useEthiopicLanguage();
  const [text, setText] = useState("");
  const keyboard = useEthiopicKeyboard({ layout: "amharic-mnemonic" });

  return (
    <main>
      <h1>React</h1>
      <p>
        Type Latin keys, such as <kbd>selam</kbd>, to get Ethiopic text. The field is an ordinary
        controlled textarea: <code>onChange</code> sees the converted text.
      </p>

      <div className="settings">
        <label>
          Layout
          <select
            value={keyboard.layout.id}
            onChange={(event) => keyboard.setLayout(event.target.value)}
          >
            {layouts.map((layout) => (
              <option key={layout.id} value={layout.id}>
                {layout.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Language
          <select value={tag} onChange={(event) => setLanguage(event.target.value)}>
            <option value="am">አማርኛ (Amharic)</option>
            <option value="ti">ትግርኛ (Tigrinya)</option>
          </select>
        </label>
        <label>
          Typography
          <select value={preset} onChange={(event) => setPreset(event.target.value)}>
            {TYPOGRAPHY_PRESETS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label htmlFor="message">Message</label>
      <textarea
        id="message"
        ref={keyboard.ref}
        lang={tag}
        rows={4}
        value={text}
        onChange={(event) => setText(event.target.value)}
        autoCapitalize="off"
        spellCheck={false}
      />
      <button type="button" aria-pressed={keyboard.enabled} onClick={keyboard.toggle}>
        Ethiopic typing
      </button>

      <p aria-live="polite" id="counts">
        Words: {splitWords(text).length} · Characters: {countGraphemes(text)}
      </p>
      <p lang={tag} id="preview">
        {text}
      </p>
    </main>
  );
}
