import ReactMarkdown from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { openAsset } from "../api/storage";
import { useAssetUrl } from "./useAssetUrl";

const MEMOLIB_ASSET_RE = /^memolib-asset:([a-f0-9-]+)$/;

/** The asset id in a `memolib-asset:<uuid>` reference, if that is what it is. */
function assetRef(url: string | undefined): string | null {
  return url?.match(MEMOLIB_ASSET_RE)?.[1] ?? null;
}

// `memolib-asset:` references are passed through untouched; the `a` and `img`
// renderers below resolve them, because a private file has no plain URL.
function transformUrl(url: string | undefined): string {
  return url ?? "";
}

/** An embedded attachment: fetched with the session token, shown from memory. */
function AssetImage({ id, alt }: { id: string; alt: string }) {
  const { url, failed } = useAssetUrl(id);
  if (failed) return <span className="md-asset-missing">[{alt || "image"} unavailable]</span>;
  if (!url) return <span className="thumb-skeleton md-asset-loading" aria-hidden />;
  return <img src={url} alt={alt} />;
}

// rehype-sanitize runs on the rehype tree *before* react-markdown applies
// `urlTransform`, so it sees the raw `memolib-asset:<uuid>` URL. The GitHub
// default schema only allows a fixed protocol allowlist (http/https/mailto/…),
// which would strip our custom `memolib-asset:` scheme from src/href and break
// attachment rendering. Extend the allowlist so the refs survive sanitization;
// the `a` and `img` renderers then resolve them.
const sanitizeSchema = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href ?? []), "memolib-asset"],
    src: [...(defaultSchema.protocols?.src ?? []), "memolib-asset"],
  },
};

export interface MarkdownProps {
  body: string;
}

export function Markdown({ body }: MarkdownProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
      urlTransform={transformUrl}
      components={{
        // `node` is react-markdown's hast node — drop it so it doesn't leak
        // onto the DOM element via the rest spread.
        a: ({ href, children, node: _node, ...rest }) => {
          const id = assetRef(href);
          if (id) {
            return (
              <a
                href={href}
                {...rest}
                onClick={(e) => {
                  e.preventDefault();
                  void openAsset(id);
                }}
              >
                {children}
              </a>
            );
          }
          return (
            <a href={href} target="_blank" rel="noreferrer noopener" {...rest}>
              {children}
            </a>
          );
        },
        img: ({ src, alt, node: _node, ...rest }) => {
          const id = assetRef(src);
          if (id) return <AssetImage id={id} alt={alt ?? ""} />;
          return <img src={src} alt={alt ?? ""} loading="lazy" {...rest} />;
        },
      }}
    >
      {body}
    </ReactMarkdown>
  );
}
