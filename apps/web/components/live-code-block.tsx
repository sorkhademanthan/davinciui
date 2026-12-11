"use client";

import { useEffect, useState } from "react";
import { usePlaygroundStore } from "@/hooks/use-playground-store";
import { CopyButton } from "@/components/copy-button";

interface LiveCodeBlockProps {
    defaultCode: string;
    /**
     * Pre-highlighted HTML for `defaultCode`, produced at build time so the
     * default state never calls the highlight API. Only personalized code
     * (after a user edits a playground) hits `/api/docs/source`.
     */
    defaultHtml?: string;
    lang?: string;
    /**
     * Registry slug that owns this block. Generated playground code is only
     * honored when the store's slug matches — otherwise stale code from a
     * previously visited component page would leak in (the store outlives
     * navigation).
     */
    slug: string;
}

export function LiveCodeBlock({ defaultCode, defaultHtml, lang = "tsx", slug }: LiveCodeBlockProps) {
    const code = usePlaygroundStore((state) => state.code);
    const codeSlug = usePlaygroundStore((state) => state.codeSlug);
    const isDirty = usePlaygroundStore((state) => state.dirtySlugs[slug] === true);
    const liveCode = codeSlug === slug && isDirty ? code : "";
    const [displayCode, setDisplayCode] = useState(defaultCode);
    const [html, setHtml] = useState(defaultHtml ?? "");
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        // Initialize store with default if empty
        usePlaygroundStore.getState().setPersonalizedCode(slug, defaultCode, false);
    }, [defaultCode, slug]);

    useEffect(() => {
        if (liveCode) {
            setDisplayCode(liveCode);
        }
    }, [liveCode]);

    useEffect(() => {
        if (!liveCode && defaultHtml && displayCode === defaultCode) {
            setHtml(defaultHtml);
            return;
        }
        let active = true;
        const fetchHtml = async () => {
            try {
                const response = await fetch("/api/docs/source", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ code: displayCode, lang }),
                });
                if (!response.ok) return;
                const data = await response.json();
                if (active && data.html) {
                    setHtml(data.html);
                }
            } catch (e) {
                console.error("Failed to fetch highlighted code", e);
            }
        };
        fetchHtml();
        return () => { active = false; };
    }, [defaultCode, defaultHtml, displayCode, lang, liveCode]);

    if (!isMounted) {
        return (
            <div className="relative text-sm w-full border border-border overflow-hidden bg-zinc-100 dark:bg-zinc-900/50 rounded-xl min-h-[200px]">
                <div className="h-full flex items-center justify-center p-4">
                    <pre className="text-muted-foreground w-full overflow-x-auto"><code>{defaultCode}</code></pre>
                </div>
            </div>
        );
    }

    return (
        <div className="relative text-sm w-full border border-border overflow-hidden bg-zinc-100 dark:bg-zinc-900/50 rounded-xl min-h-[200px] flex flex-col" data-code-block>
            <CopyButton code={displayCode.trim()} />
            <div
                className="flex-1 min-h-[200px] [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre]:!overflow-y-hidden overflow-auto"
                dangerouslySetInnerHTML={{ __html: html || `<pre><code>${displayCode.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>` }}
            />
        </div>
    );
}
