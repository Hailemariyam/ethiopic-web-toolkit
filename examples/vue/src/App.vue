<script setup lang="ts">
import { getKeyboardLayouts } from "@ethiopic/keyboard";
import { countGraphemes, splitWords } from "@ethiopic/text-utils";
import { createTypography, TYPOGRAPHY_PRESETS } from "@ethiopic/typography";
import { useEthiopicKeyboard, useEthiopicLanguage, useTypographyStylesheet } from "@ethiopic/vue";
import { computed, ref } from "vue";

const layouts = getKeyboardLayouts().list();
const preset = ref("general-web");
useTypographyStylesheet(() => createTypography({ preset: preset.value }));

const { language, tag } = useEthiopicLanguage();
const text = ref("");
const { target, layout, setLayout, enabled } = useEthiopicKeyboard({ layout: "amharic-mnemonic" });
const counts = computed(
  () => `Words: ${splitWords(text.value).length} · Characters: ${countGraphemes(text.value)}`,
);
const subject = ref("");
</script>

<template>
  <main>
    <h1>Vue</h1>
    <p>
      Type Latin keys, such as <kbd>selam</kbd>, to get Ethiopic text. <code>v-model</code> sees the
      converted text.
    </p>

    <div class="settings">
      <label>
        Layout
        <select :value="layout.id" @change="setLayout(($event.target as HTMLSelectElement).value)">
          <option v-for="entry in layouts" :key="entry.id" :value="entry.id">
            {{ entry.name }}
          </option>
        </select>
      </label>
      <label>
        Language
        <select v-model="language">
          <option value="am">አማርኛ (Amharic)</option>
          <option value="ti">ትግርኛ (Tigrinya)</option>
        </select>
      </label>
      <label>
        Typography
        <select v-model="preset">
          <option v-for="entry in TYPOGRAPHY_PRESETS" :key="entry.id" :value="entry.id">
            {{ entry.name }}
          </option>
        </select>
      </label>
    </div>

    <label for="subject">Subject (v-ethiopic-keyboard)</label>
    <input
      id="subject"
      v-model="subject"
      v-ethiopic-keyboard="'amharic-mnemonic'"
      :lang="tag"
      autocapitalize="off"
      spellcheck="false"
    />

    <label for="message">Message (useEthiopicKeyboard)</label>
    <textarea
      id="message"
      ref="target"
      v-model="text"
      :lang="tag"
      rows="4"
      autocapitalize="off"
      spellcheck="false"
    ></textarea>
    <label class="check"><input v-model="enabled" type="checkbox" /> Ethiopic typing</label>

    <p id="counts" aria-live="polite">{{ counts }}</p>
    <p id="preview" :lang="tag">{{ text }}</p>
  </main>
</template>
