import { useEffect } from "react";
import { api } from "./lib/api";
import { attempt, start, useStore } from "./lib/store";
import { Logs } from "./pages/Logs";
import { Mods } from "./pages/Mods";
import { Play } from "./pages/Play";
import { Servers } from "./pages/Servers";
import { Settings } from "./pages/Settings";
import { Button, Empty } from "./ui/kit";
import { Shell } from "./ui/Shell";

const views = { play: Play, mods: Mods, servers: Servers, logs: Logs, settings: Settings };

export function App() {
  const { page, ready, fatal } = useStore();
  useEffect(() => void start(), []);
  const View = views[page];
  return (
    <Shell>
      {ready ? (
        <View />
      ) : (
        fatal && (
          <Empty title="Your library could not be opened" text={fatal}>
            <Button onClick={() => attempt(() => api.openPlace("data"), "The folder did not open")}>Open folder</Button>
            <Button kind="primary" onClick={start}>Try again</Button>
          </Empty>
        )
      )}
    </Shell>
  );
}
