import { formatEthiopicNumber } from "@ethiopic/text-utils";
import { Message } from "./message";

// A Server Component: this runs on the server only, and the HTML arrives ready to read.
export default function Page() {
  const year = new Date().getFullYear();
  return (
    <main>
      <h1>Next.js</h1>
      <p>
        Type Latin keys, such as <kbd>selam</kbd>, to get Ethiopic text. The page is rendered on the
        server; the keyboard is attached in the browser after hydration.
      </p>
      <p id="server-rendered">
        Rendered on the server in <span lang="am">{formatEthiopicNumber(year)}</span> ({year}).
      </p>
      <Message />
    </main>
  );
}
