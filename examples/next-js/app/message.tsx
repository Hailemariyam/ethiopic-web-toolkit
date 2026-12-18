"use client";

import { useEthiopicKeyboard } from "@ethiopic/react";
import { countGraphemes } from "@ethiopic/text-utils";
import { useState } from "react";

export function Message() {
  const [text, setText] = useState("");
  const { ref, enabled, toggle, controller } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
  return (
    <div className="message">
      <label htmlFor="message">Message</label>
      <textarea
        id="message"
        ref={ref}
        lang="am"
        rows={4}
        value={text}
        onChange={(event) => setText(event.target.value)}
        autoCapitalize="off"
        spellCheck={false}
        data-keyboard={controller === null ? "waiting" : "attached"}
      />
      <button type="button" aria-pressed={enabled} onClick={toggle}>
        Ethiopic typing
      </button>
      <p id="counts" aria-live="polite">
        Characters: {countGraphemes(text)}
      </p>
    </div>
  );
}
