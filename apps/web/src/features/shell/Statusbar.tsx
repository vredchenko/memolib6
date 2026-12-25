import { Tooltip } from "@memolib6/ui";
import { useAssets, useDirs, useMemos, useTags, useVersion } from "../../api/client";

const REPO_URL = "https://github.com/vredchenko/memolib6";

export function Statusbar() {
  const dirs = useDirs();
  const memos = useMemos();
  const tags = useTags();
  const assets = useAssets();
  const version = useVersion();

  return (
    <div className="statusbar">
      <span className="dot" /> Synced just now
      <span className="sep" />
      {memos.length} notes
      <span className="sep" />
      {dirs.length} folders
      <span className="sep" />
      {tags.length} tags
      <span className="sep" />
      {assets.length} attachments
      <span className="sep" />
      <Tooltip label="Running version — view the source">
        <a className="version" href={REPO_URL} target="_blank" rel="noreferrer">
          {version}
        </a>
      </Tooltip>
    </div>
  );
}
