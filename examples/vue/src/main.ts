import "./styles.css";

import { EthiopicPlugin } from "@ethiopic/vue";
import { createApp } from "vue";
import App from "./App.vue";

// The plugin registers v-ethiopic-keyboard for every component.
createApp(App).use(EthiopicPlugin).mount("#app");
