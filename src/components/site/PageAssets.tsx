import { bundle_scripts, bundle_styles } from "@/lib/page-bundles";
import { DeferredScripts } from "@/components/site/DeferredScripts";

function serialize_value(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function serialize_globals(globals?: Record<string, unknown>): string {
  if (!globals) {
    return "";
  }
  return Object.entries(globals)
    .filter(([key]) => /^[A-Za-z_$][\w$]*$/.test(key))
    .map(([key, value]) => `window.${key}=${serialize_value(value)};`)
    .join("");
}

export function PageStyles({ page_key }: { page_key: string }) {
  return (
    <>
      {bundle_styles(page_key).map((src) => (
        <link
          key={src}
          rel="stylesheet"
          href={`/static/${src}`}
          precedence="default"
        />
      ))}
    </>
  );
}

export function PageScripts({
  page_key,
  globals,
  inline,
}: {
  page_key: string;
  globals?: Record<string, unknown>;
  inline?: string;
}) {
  const serialized = serialize_globals(globals);
  return (
    <>
      {serialized ? (
        <script dangerouslySetInnerHTML={{ __html: serialized }} />
      ) : null}
      {inline ? <script dangerouslySetInnerHTML={{ __html: inline }} /> : null}
      <DeferredScripts page_key={page_key} sources={bundle_scripts(page_key)} />
    </>
  );
}
