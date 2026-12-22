"use client";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { useState } from "react";
import { Bold, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Undo2 } from "lucide-react";
import { MediaDialog } from "./media";

export function RichEditor({ id, value, onChange }: { id?: string; value: string; onChange: (html: string) => void }) {
  const [pic, setPic] = useState(false);
  const editor = useEditor({
    immediatelyRender: false, content: value,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } }), Image],
    editorProps: { attributes: { class: "prose-m min-h-44 max-w-none p-4 outline-none", ...(id ? { id } : {}), role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  const on = useEditorState({ editor, selector: ({ editor: e }) => ({ b: !!e?.isActive("bold"), i: !!e?.isActive("italic"), h2: !!e?.isActive("heading", { level: 2 }), h3: !!e?.isActive("heading", { level: 3 }), ul: !!e?.isActive("bulletList"), ol: !!e?.isActive("orderedList"), q: !!e?.isActive("blockquote"), a: !!e?.isActive("link") }) });
  if (!editor) return <div className="min-h-56 border bg-white" />;
  const c = () => editor.chain().focus();
  const link = () => {
    const url = prompt("Link address. Use /product/… for your own pages, or a full https:// address. Leave empty to remove the link.", editor.getAttributes("link").href ?? "");
    if (url === null) return;
    if (!url) c().unsetLink().run(); else if (/^(\/|https?:\/\/|mailto:|tel:)/.test(url)) c().extendMarkRange("link").setLink({ href: url }).run(); else alert("Start the address with / or https://");
  };
  const tools = [["Heading", Heading2, on?.h2, () => c().toggleHeading({ level: 2 }).run()], ["Smaller heading", Heading3, on?.h3, () => c().toggleHeading({ level: 3 }).run()], ["Bold", Bold, on?.b, () => c().toggleBold().run()], ["Italic", Italic, on?.i, () => c().toggleItalic().run()], ["Link", Link2, on?.a, link], ["Bulleted list", List, on?.ul, () => c().toggleBulletList().run()], ["Numbered list", ListOrdered, on?.ol, () => c().toggleOrderedList().run()], ["Quote", Quote, on?.q, () => c().toggleBlockquote().run()], ["Line", Minus, false, () => c().setHorizontalRule().run()], ["Picture", ImageIcon, false, () => setPic(true)], ["Undo", Undo2, false, () => c().undo().run()], ["Redo", Redo2, false, () => c().redo().run()]] as const;
  return (
    <div className="border border-[#cdb9af] bg-white focus-within:border-burgundy">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap border-b bg-ivory">{tools.map(([l, I, a, f]) => <button key={l} type="button" title={l} aria-label={l} aria-pressed={!!a} onClick={f} className="grid size-10 place-items-center hover:bg-blush aria-pressed:bg-burgundy aria-pressed:text-gold"><I className="size-4" /></button>)}</div>
      <EditorContent editor={editor} />
      <MediaDialog open={pic} onOpenChange={setPic} onPick={([x]) => { const alt = prompt("Describe the picture (ALT text)", x.alt) ?? ""; c().setImage({ src: x.url, alt }).run(); }} />
    </div>
  );
}
