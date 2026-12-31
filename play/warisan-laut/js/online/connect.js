// Connects the online save to the browser and to the windows. main.js only needs what this gives back.
import { CONFIG as config } from "../config.js";
import { openChoice, openFamilyCode, openJoin } from "../ui/family-code.js";
import { toast } from "../ui/toast.js";
import { askServer } from "./api.js";
import { newSync } from "./sync.js";

export function connectOnline({ save, storage, isStopped, canInterrupt, showScreen }) {
  const sync = newSync({
    save, storage, config, ask: askServer,
    game: {
      isStopped,
      canInterrupt,
      showReplaced(isFromOnline) {
        showScreen();
        if (isFromOnline) toast("Kemajuan keluarga dimuat!", { picture: "icon-home", kind: "good", seconds: 4 });
      },
      showChoice: openChoice,
      showProblem: () => toast("Simpanan online bermasalah. Buka Kode Keluarga.", { kind: "bad", seconds: 5 }),
    },
  });

  document.addEventListener("visibilitychange", () => (document.hidden ? sync.hurry() : sync.cameBack()));
  window.addEventListener("online", () => sync.hurry());

  return {
    start: sync.start,
    saved: sync.saved,
    openPanel: (whenClosed) => openFamilyCode(sync, whenClosed),
    openJoin: (whenClosed) => openJoin(sync, whenClosed),
  };
}
