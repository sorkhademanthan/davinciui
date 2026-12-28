import Link from "next/link";
import { Check } from "lucide-react";
import { highlightCode } from "@/lib/shiki";
import { absoluteUrl } from "@/lib/site";
import type { BlockIndexItem } from "@/lib/blocks/types";
import type { BlockIndexName } from "@/registry/generated/block-index";
import { CopyIconButton } from "./block-viewer";
import { guides } from "./block-guides";

async function Snippet({
  code,
  label,
  shell = false,
}: {
  code: string;
  label: string;
  shell?: boolean;
}) {
  const html = await highlightCode(code, shell ? "bash" : "tsx");
  return (
    <div className="my-4 min-w-0 overflow-hidden rounded-xl border border-line bg-muted/20">
      <div className="flex items-center justify-between border-b border-line px-3 py-1 text-xs font-medium text-muted-foreground">
        {label}
        <CopyIconButton text={code} label={`Copy ${label}`} />
      </div>
      <div
        data-code-block
        data-line-numbers="false"
        className="text-[13px] leading-6 [&_pre]:overflow-x-auto [&_pre]:p-4"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

export function BlockGuide({ block }: { block: BlockIndexItem }) {
  const info = guides[block.name as BlockIndexName];
  const importPath = block.files?.[0]?.target.replace(/\.tsx$/, "");
  const usage = `import { ${info.component} } from "@/${importPath}"

export function Example() {
  return <${info.component} />
}`;
  const install = `pnpm dlx shadcn@latest add ${absoluteUrl(`/r/${block.name}.json`)}`;
  return (
    <div className="mx-auto mt-10 max-w-4xl space-y-10 text-[15px] leading-7 text-muted-foreground [overflow-wrap:anywhere] [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-foreground [&_section]:scroll-mt-36">
      <section id="features">
        <h2>Features</h2>
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {info.features.map((text) => (
            <li key={text} className="flex gap-2.5">
              <Check className="mt-1.5 size-4 shrink-0 text-foreground" />
              {text}
            </li>
          ))}
        </ul>
      </section>
      <section id="installation">
        <h2>Installation</h2>
        <p>
          Start with React, TypeScript and Tailwind CSS v4. Follow the{" "}
          <Link
            href="/docs/installation"
            className="text-foreground underline underline-offset-4"
          >
            project setup guide
          </Link>{" "}
          if you haven’t configured shadcn and the @ alias.
        </p>
        <Snippet shell label="installation" code={install} />
        <h3>Manual installation</h3>
        <p>
          Open Code in the{" "}
          <a
            href="#preview"
            className="text-foreground underline underline-offset-4"
          >
            block viewer
          </a>{" "}
          and copy each file to the path shown below. Keep the filenames
          together so relative imports resolve.
        </p>
        <ul className="mt-2 font-mono text-sm leading-7 text-foreground">
          {block.files?.map((f) => (
            <li key={f.target}>{f.target}</li>
          ))}
        </ul>
        {block.dependencies?.length ? (
          <Snippet
            shell
            label="dependencies"
            code={`pnpm add ${block.dependencies.join(" ")}`}
          />
        ) : (
          <p className="mt-2">No additional packages are required.</p>
        )}
      </section>
      <section id="usage">
        <h2>Usage</h2>
        <p>{info.usage}</p>
        <Snippet code={usage} label="basic usage" />
      </section>
      <section id="customization">
        <h2>Customization</h2>
        <p>{info.customization}</p>
        <Snippet code={info.example} label="custom example" />
      </section>
      <section id="props">
        <h2>Props and defaults</h2>
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full table-fixed text-left text-sm leading-5 max-sm:block">
            <thead className="bg-muted/40 text-foreground max-sm:sr-only">
              <tr>
                {["Option", "Default", "Description"].map((label, i) => (
                  <th
                    scope="col"
                    key={label}
                    className={`p-2 font-medium sm:p-3 ${i === 0 ? "w-[29%]" : i === 1 ? "w-[23%]" : ""}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {info.props.map(([name, value, purpose]) => (
                <tr
                  key={name}
                  className="border-t border-line align-top max-sm:grid max-sm:gap-1 max-sm:p-4 max-sm:first:border-t-0"
                >
                  <th
                    scope="row"
                    className="font-mono text-[13px] font-medium leading-5 text-foreground sm:p-3"
                  >
                    {name}
                  </th>
                  <td className="sm:p-3">
                    <span className="sm:hidden">Default · </span>
                    {value}
                  </td>
                  <td className="sm:p-3">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Accessibility</h3>
        <p>{info.accessibility}</p>
        <h3>Light and dark mode</h3>
        <p>
          The block follows your site theme. Apply the dark class to a parent,
          keep the shadcn color variables in your global stylesheet and use the
          header toggle to compare both previews.
        </p>
      </section>
    </div>
  );
}
