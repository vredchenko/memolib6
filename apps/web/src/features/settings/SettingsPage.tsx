import { Button, Checkbox, IconButton, Kbd, Segmented, Select, Slider } from "@memolib6/ui";
import clsx from "clsx";
import { X } from "lucide-react";
import { deleteAccount, signOut, useSession } from "../../api/auth";
import { useAssets, useDirs, useMemos, useTags, useVersion } from "../../api/client";
import { navCloseSettings } from "../../app/nav";
import {
  type EditorBehaviour,
  type TagColorStrategy,
  THEME_LABELS,
  type Theme,
  useTweaksStore,
} from "../../store/tweaks";
import { useUiStore } from "../../store/ui";

const TABS = [
  "appearance",
  "editor",
  "shortcuts",
  "storage",
  "sync",
  "import-export",
  "about",
] as const;
type Tab = (typeof TABS)[number];

const TAB_LABELS: Record<Tab, string> = {
  appearance: "Appearance",
  editor: "Editor",
  shortcuts: "Shortcuts",
  storage: "Storage",
  sync: "Sync",
  "import-export": "Import / Export",
  about: "About",
};

/**
 * Settings as a full-page main-area view (#92). Dispatched by `view.kind ===
 * "settings"` (the `/settings` route) — no longer a Modal. Close (X / Esc /
 * back) returns to the previous view via `navCloseSettings`.
 */
export function SettingsPage() {
  const tab = useUiStore((s) => s.settingsTab) as Tab;
  const setTab = useUiStore((s) => s.setSettingsTab);
  const close = navCloseSettings;

  return (
    <div className="settings-page">
      <aside className="settings-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={clsx({ on: tab === t })}
            onClick={() => setTab(t)}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </aside>
      <div className="settings-body">
        <div className="settings-header">
          <h2>{TAB_LABELS[tab]}</h2>
          <IconButton tooltip="Close" onClick={close}>
            <X size={14} strokeWidth={1.5} />
          </IconButton>
        </div>
        <div className="settings-content">
          {tab === "appearance" && <Appearance />}
          {tab === "editor" && <Editor />}
          {tab === "shortcuts" && <Shortcuts />}
          {tab === "storage" && <Storage />}
          {tab === "sync" && <Sync />}
          {tab === "import-export" && <ImportExport />}
          {tab === "about" && <About />}
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="settings-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Row({
  label,
  children,
  disabled,
}: {
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className={clsx("settings-row", { "is-disabled": disabled })}>
      <span className="settings-label">{label}</span>
      <div className="settings-control">{children}</div>
    </div>
  );
}

function Appearance() {
  const t = useTweaksStore();
  // All three themes are always bundled (ADR-022, #118) — offer them all.
  const themeOptions = (Object.keys(THEME_LABELS) as Theme[]).map((k) => ({
    value: k,
    label: THEME_LABELS[k],
  }));
  return (
    <>
      <Section title="Theme">
        <Segmented<Theme>
          ariaLabel="Theme"
          value={t.theme}
          onChange={(v) => t.set("theme", v)}
          options={themeOptions}
        />
      </Section>
      <Section title="Layout">
        <Row label={`Sidebar width (${t.sidebarWidth}px)`}>
          <Slider
            min={200}
            max={400}
            value={t.sidebarWidth}
            onChange={(e) => t.set("sidebarWidth", Number(e.target.value))}
          />
        </Row>
        <Row label={`Note list width (${t.listWidth}px)`}>
          <Slider
            min={240}
            max={500}
            value={t.listWidth}
            onChange={(e) => t.set("listWidth", Number(e.target.value))}
          />
        </Row>
      </Section>
      <Section title="Tags">
        <Row label="New tag default color">
          <Segmented<TagColorStrategy>
            ariaLabel="Colour for new tags"
            value={t.tagColorStrategy}
            onChange={(v) => t.set("tagColorStrategy", v)}
            options={[
              { value: "max-distance", label: "max-distance" },
              { value: "random", label: "random" },
            ]}
          />
        </Row>
      </Section>
    </>
  );
}

const BEHAVIOUR_LABELS: Record<keyof EditorBehaviour, string> = {
  autoPair: "Auto-pair brackets",
  wrap: "Word wrap",
  lineNumbers: "Line numbers",
};
const BEHAVIOUR_KEYS = Object.keys(BEHAVIOUR_LABELS) as (keyof EditorBehaviour)[];

function Editor() {
  const t = useTweaksStore();
  // CodeMirror is the only editor (ADR-022, #118) — no source picker.
  const behaviour = t.editor;
  return (
    <>
      <Section title="Editor font size">
        <Row label={`${t.editorFontSize}px`}>
          <Slider
            min={11}
            max={18}
            value={t.editorFontSize}
            onChange={(e) => t.set("editorFontSize", Number(e.target.value))}
          />
        </Row>
      </Section>
      <Section title="Behaviour">
        {BEHAVIOUR_KEYS.map((key) => (
          <Row key={key} label={BEHAVIOUR_LABELS[key]}>
            <Checkbox
              checked={behaviour[key]}
              onChange={(e) => t.setEditorBehaviour(key, e.target.checked)}
            />
          </Row>
        ))}
      </Section>
    </>
  );
}

function Shortcuts() {
  const items: Array<[string, string]> = [
    ["⌘N", "New note"],
    ["⌘⇧N", "New folder"],
    ["⌘K", "Focus search"],
    ["⌘,", "Settings"],
    ["F2", "Rename selected"],
    ["⌘⌫", "Delete note"],
    ["Esc", "Close / cancel"],
    ["⌘\\", "Toggle sidebar"],
  ];
  return (
    <table className="kbd-table">
      <tbody>
        {items.map(([k, v]) => (
          <tr key={k}>
            <td>
              <Kbd>{k}</Kbd>
            </td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Storage() {
  const dirs = useDirs();
  const memos = useMemos();
  const tags = useTags();
  const assets = useAssets();
  const totalBytes = assets.reduce((acc, a) => acc + a.size, 0);
  return (
    <Section title="Stats">
      <div className="stat-grid">
        <Stat label="Notes" value={memos.length} />
        <Stat label="Folders" value={dirs.length} />
        <Stat label="Tags" value={tags.length} />
        <Stat label="Attachments" value={assets.length} />
        <Stat label="Total size" value={`${(totalBytes / 1024 / 1024).toFixed(1)} MB`} />
      </div>
    </Section>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat-card">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function Sync() {
  return (
    <>
      <Section title="Status">
        <div className="sync-status is-disabled">
          <span className="dot" /> Not configured
        </div>
      </Section>
      <Section title="Sync target (mock)">
        <Row label="Backend" disabled>
          <Select disabled>
            <option>Local only</option>
            <option>WebDAV</option>
            <option>S3</option>
            <option>Dropbox</option>
          </Select>
        </Row>
        <Row label="End-to-end encryption" disabled>
          <Checkbox disabled />
        </Row>
        <Row label="Sync interval" disabled>
          <Segmented
            disabled
            ariaLabel="Sync interval"
            value="1min"
            onChange={() => undefined}
            options={[
              { value: "1min", label: "1 min" },
              { value: "5min", label: "5 min" },
              { value: "manual", label: "Manual" },
            ]}
          />
        </Row>
      </Section>
    </>
  );
}

function ImportExport() {
  return (
    <>
      {/* Import/Export is not implemented yet — buttons disabled until wired. See import/export issue. */}
      <Section title="Import">
        <div className="action-grid">
          <Button disabled>From folder of .md</Button>
          <Button disabled>From Joplin</Button>
          <Button disabled>From Evernote</Button>
          <Button disabled>From Notion</Button>
        </div>
      </Section>
      <Section title="Export">
        <div className="action-grid">
          <Button disabled>As JEX</Button>
          <Button disabled>As folder bundle</Button>
          <Button disabled>As PDF</Button>
          <Button disabled>As CSV</Button>
        </div>
      </Section>
    </>
  );
}

function About() {
  const version = useVersion();
  const session = useSession();
  const ask = useUiStore((s) => s.ask);
  const toast = useUiStore((s) => s.toast);
  const confirmDelete = (anchor: HTMLElement) =>
    ask({
      title: "Delete your account?",
      body: "Your account and everything in your library, including attachments and the Trash, will be deleted for good. This cannot be undone.",
      confirmLabel: "Delete account",
      anchor,
      onConfirm: () => {
        deleteAccount().catch((err) => toast((err as Error).message, "error"));
      },
    });
  return (
    <div className="about-block">
      <h2>memolib6</h2>
      <p className="muted">version {version}</p>
      <p>Personal knowledge base. Self-hosted, with a private library for each account.</p>
      <h3 className="about-subhead">Account</h3>
      <div className="account-row">
        <span className="muted">{session?.user.email ?? "Not signed in"}</span>
        <Button onClick={() => void signOut()}>Sign out</Button>
        <Button variant="danger" onClick={(e) => confirmDelete(e.currentTarget)}>
          Delete account
        </Button>
      </div>
      <ul className="link-list">
        <li>
          <a href="https://github.com/vredchenko/memolib6" target="_blank" rel="noreferrer">
            Source on GitHub
          </a>
        </li>
      </ul>
    </div>
  );
}
