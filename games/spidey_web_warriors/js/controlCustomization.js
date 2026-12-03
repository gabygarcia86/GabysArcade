/*
 * Control customization: keyboard rebinding with conflict handling, restoring defaults,
 * and the touch layout editor's save/cancel/reset actions. The screens themselves are
 * built in menus.js; this file holds the rules.
 */
(function (SW) {
  "use strict";

  // Actions that can't be left without a key, or the game would be unplayable.
  const REQUIRED = ["left", "right", "jump", "attack", "web", "swing", "pause"];

  const Controls = {
    REQUIRED,

    // Starts listening for a key. cb(changed) runs when it's done.
    rebind(action, slot, cb) {
      SW.Input.capture((code) => {
        let msg = "";
        if (code) {
          const keys = SW.Save.data.settings.keys;
          const prev = keys[action][slot];
          // A key can only do one thing: take it off any other action first.
          for (const a of Object.keys(keys)) {
            keys[a] = keys[a].map((c, i) => (c === code && !(a === action && i === slot) ? "" : c));
          }
          keys[action][slot] = code;
          // If that left a required action with no key, give it the replaced key back.
          for (const a of REQUIRED) {
            if (!keys[a][0] && !keys[a][1]) {
              keys[a][0] = prev && prev !== code ? prev : SW.Save.defaultKeys()[a][0];
              msg = `${SW.Input.LABELS[a]} needs a key, so it kept ${SW.Input.keyName(keys[a][0])}.`;
            }
          }
          SW.Save.write();
        }
        cb(!!code, msg);
      });
    },

    clearSlot(action, slot) {
      const keys = SW.Save.data.settings.keys;
      const other = keys[action][slot ? 0 : 1];
      if (REQUIRED.includes(action) && !other) return false;
      keys[action][slot] = "";
      SW.Save.write();
      return true;
    },

    resetKeys() {
      SW.Save.data.settings.keys = SW.Save.defaultKeys();
      SW.Save.write();
    },

    // A short legend for the pause screen and the character info panel.
    legend() {
      const k = SW.Save.data.settings.keys;
      const n = (a) => [k[a][0], k[a][1]].filter(Boolean).map((c) => SW.Input.keyName(c)).join(" / ") || "—";
      return SW.Input.ACTIONS.map((a) => ({ action: a, label: SW.Input.LABELS[a], keys: n(a) }));
    },

    // Touch editor
    startTouchEdit() {
      SW.Touch.startEdit();
    },
    saveTouchEdit() {
      SW.Touch.endEdit(true);
    },
    cancelTouchEdit() {
      SW.Touch.endEdit(false);
    },
    resetTouch() {
      SW.Touch.resetLayout();
    },
  };

  SW.Controls = Controls;
})(window.SW);
