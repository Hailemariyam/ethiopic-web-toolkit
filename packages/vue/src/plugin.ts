import type { Plugin } from "vue";
import { vEthiopicKeyboard } from "./directive.js";

/**
 * Registers `v-ethiopic-keyboard` for the whole application. Components can also import
 * `vEthiopicKeyboard` instead.
 *
 * @example createApp(App).use(EthiopicPlugin).mount("#app");
 */
export const EthiopicPlugin: Plugin = {
  install(app) {
    app.directive("ethiopic-keyboard", vEthiopicKeyboard);
  },
};
