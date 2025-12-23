import React, { useState } from "react";
import { DatedActivity } from "../Itinerary/ItineraryPanel";

export type UserPin = DatedActivity & {
  tripId?: string | null;
  createdAt?: any;
  updatedAt?: any;
};

type AllPinsDrawerProps = {
  open: boolean;
  pins: UserPin[];
  onClose: () => void;
  onFocusPin: (pin: UserPin) => void;
  onRenamePin?: (id: string, name: string) => Promise<void> | void;
  onDeletePin?: (id: string) => Promise<void> | void;
};

const drawerStyle: React.CSSProperties = {
  position: "fixed",
  top: 0,
  right: 0,
  height: "100vh",
  width: 340,
  maxWidth: "90vw",
  background: "#fff",
  boxShadow: "-2px 0 8px rgba(0,0,0,0.15)",
  zIndex: 1000,
  display: "flex",
  flexDirection: "column",
};

const headerStyle: React.CSSProperties = {
  padding: "1rem",
  borderBottom: "1px solid #eee",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const listStyle: React.CSSProperties = {
  flex: 1,
  overflowY: "auto",
  padding: "0.75rem 1rem",
};

const itemStyle: React.CSSProperties = {
  padding: "0.6rem 0.4rem",
  borderBottom: "1px solid #f0f0f0",
  cursor: "pointer",
};

export default function AllPinsDrawer({ open, pins, onClose, onFocusPin, onRenamePin, onDeletePin }: AllPinsDrawerProps) {
  if (!open) return null;
  return (
    <aside style={drawerStyle} aria-label="All pins">
      <div style={headerStyle}>
        <strong>All Pins ({pins.length})</strong>
        <button onClick={onClose} style={{ padding: "0.4rem 0.75rem", borderRadius: 8, border: "1px solid #ccc", background: "#fafafa", cursor: "pointer" }}>Close</button>
      </div>
      <div style={listStyle}>
        {pins.length === 0 && <div style={{ color: "#666", fontStyle: "italic" }}>No pins yet.</div>}
        {pins.map((pin) => (
          <PinRow
            key={pin.id}
            pin={pin}
            onFocus={() => onFocusPin(pin)}
            onRename={onRenamePin}
            onDelete={onDeletePin}
          />
        ))}
      </div>
    </aside>
  );
}

function PinRow({ pin, onFocus, onRename, onDelete }: { pin: UserPin; onFocus: () => void; onRename?: (id: string, name: string) => Promise<void> | void; onDelete?: (id: string) => Promise<void> | void; }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(pin.name || "Custom Pin");
  const [busy, setBusy] = useState(false);

  return (
    <div style={{ ...itemStyle }}>
      {!editing ? (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div onClick={onFocus} style={{ cursor: "pointer" }} title={pin.description || pin.name}>
            <div style={{ fontWeight: 600 }}>{pin.name || "Custom Pin"}</div>
            <div style={{ fontSize: 12, color: "#666" }}>
              {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => setEditing(true)}
              style={{ padding: "0.25rem 0.5rem", border: "1px solid #ddd", background: "#fafafa", borderRadius: 6, cursor: "pointer" }}
            >
              Rename
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                if (!onDelete || !pin.id) return;
                setBusy(true);
                try { await onDelete(pin.id); } finally { setBusy(false); }
              }}
              style={{ padding: "0.25rem 0.5rem", border: "1px solid #f3c3c3", background: "#ffeaea", color: "#b30000", borderRadius: 6, cursor: "pointer" }}
            >
              Delete
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ flex: 1, padding: "0.4rem 0.5rem", border: "1px solid #ccc", borderRadius: 6 }}
          />
          <button
            disabled={busy}
            onClick={async () => {
              if (!onRename || !pin.id) { setEditing(false); return; }
              setBusy(true);
              try { await onRename(pin.id, name.trim() || "Custom Pin"); setEditing(false); } finally { setBusy(false); }
            }}
            style={{ padding: "0.25rem 0.5rem", border: "1px solid #ddd", background: "#eef7ff", borderRadius: 6, cursor: "pointer" }}
          >
            Save
          </button>
          <button
            disabled={busy}
            onClick={() => { setName(pin.name || "Custom Pin"); setEditing(false); }}
            style={{ padding: "0.25rem 0.5rem", border: "1px solid #ddd", background: "#fafafa", borderRadius: 6, cursor: "pointer" }}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
