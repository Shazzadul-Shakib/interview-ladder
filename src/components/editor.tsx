"use client";

import Highlight from "@tiptap/extension-highlight";
import { EditorContent, useEditor, useEditorState, type Editor as Tiptap } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Code, Heading3, Highlighter, Italic, List, ListOrdered, Quote, SquareCode } from "lucide-react";

const TOOLS: { label: string; icon: typeof Bold; active: string; run: (e: Tiptap) => void }[] = [
  { label: "Bold", icon: Bold, active: "bold", run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Italic", icon: Italic, active: "italic", run: (e) => e.chain().focus().toggleItalic().run() },
  { label: "Highlight", icon: Highlighter, active: "highlight", run: (e) => e.chain().focus().toggleHighlight().run() },
  {
    label: "Heading",
    icon: Heading3,
    active: "heading",
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  { label: "Bulleted list", icon: List, active: "bulletList", run: (e) => e.chain().focus().toggleBulletList().run() },
  {
    label: "Numbered list",
    icon: ListOrdered,
    active: "orderedList",
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  { label: "Quote", icon: Quote, active: "blockquote", run: (e) => e.chain().focus().toggleBlockquote().run() },
  { label: "Inline code", icon: Code, active: "code", run: (e) => e.chain().focus().toggleCode().run() },
  { label: "Code block", icon: SquareCode, active: "codeBlock", run: (e) => e.chain().focus().toggleCodeBlock().run() },
];

/** A rich text editor that reports HTML. The server sanitises what it receives. */
export function Editor({
  label,
  initial = "",
  onChange,
}: {
  label: string;
  initial?: string;
  onChange: (html: string) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3, 4] } }), Highlight],
    content: initial,
    immediatelyRender: false,
    injectCSS: false,
    editorProps: {
      attributes: { class: "tiptap prose", role: "textbox", "aria-multiline": "true", "aria-label": label },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor }) => TOOLS.map((t) => editor?.isActive(t.active) ?? false),
  });
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface focus-within:border-foreground">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap border-b border-border p-1">
        {TOOLS.map(({ label: name, icon: Icon, run }, i) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={active?.[i] ?? false}
            onClick={() => editor && run(editor)}
            className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-soft aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          >
            <Icon aria-hidden className="size-4" />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
