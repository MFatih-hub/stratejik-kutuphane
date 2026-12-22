'use client';

// components/rich-text-editor.tsx — yazı odasının kalemi (Tiptap).
// Yalnızca bir denemenin ihtiyaç duyduğu kadar araç: başlık, kalın, italik,
// liste, alıntı, ayırıcı, dipnot, bağlantı ve görsel. "Sessiz mod" her şeyi
// karartır, yalnızca kâğıt ve metin kalır.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';

export interface RichTextEditorStats {
  words: number;
  characters: number;
}

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  onStatsChange?: (stats: RichTextEditorStats) => void;
  onImageUpload: (file: File) => Promise<string | null>;
  placeholder?: string;
}

export default function RichTextEditor({ content, onChange, onStatsChange, onImageUpload, placeholder }: RichTextEditorProps) {
  const [quiet, setQuiet] = useState(false);
  // Sessiz modda Esc ile çık
  useEffect(() => {
    if (!quiet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setQuiet(false); };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('sessiz');
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('sessiz'); };
  }, [quiet]);
  const [linkMenuOpen, setLinkMenuOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const linkMenuRef = useRef<HTMLDivElement>(null);

  // Yükleme işlevi değişse de editörün kayıtlı geri çağrıları hep en güncelini kullansın
  const onImageUploadRef = useRef(onImageUpload);
  onImageUploadRef.current = onImageUpload;

  const editor = useEditor({
    content,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, codeBlock: false, strike: false }),
      LinkExtension.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
      ImageExtension.configure({ HTMLAttributes: { loading: 'lazy' } }),
      Placeholder.configure({ placeholder: placeholder || 'Yazmaya başla…' }),
      CharacterCount,
    ],
    editorProps: {
      // Kâğıttaki metin, yayındaki yazıyla aynı biçimde görünsün diye sitenin .metin kuralları
      attributes: { class: 'rte-body metin', lang: 'tr', spellcheck: 'true' },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false;
        const file = event.dataTransfer?.files?.[0];
        if (!file || !file.type.startsWith('image/')) return false;
        event.preventDefault();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        onImageUploadRef.current(file).then((url) => {
          if (!url) return;
          const insertPos = coords ? coords.pos : view.state.selection.from;
          const node = view.state.schema.nodes.image.create({ src: url });
          view.dispatch(view.state.tr.insert(insertPos, node));
        });
        return true;
      },
      handlePaste(view, event) {
        const file = event.clipboardData?.files?.[0];
        if (!file || !file.type.startsWith('image/')) return false;
        event.preventDefault();
        onImageUploadRef.current(file).then((url) => {
          if (!url) return;
          const node = view.state.schema.nodes.image.create({ src: url });
          view.dispatch(view.state.tr.replaceSelectionWith(node));
        });
        return true;
      },
    },
    onUpdate({ editor }) {
      onChange(editor.getHTML());
      onStatsChange?.({
        words: editor.storage.characterCount.words(),
        characters: editor.storage.characterCount.characters(),
      });
    },
  });

  /** ((dipnot)): seçili metni sarar ya da boş bir dipnot açıp imleci içine koyar. */
  function insertFootnote() {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    if (empty) {
      editor.chain().focus().insertContent('(())').setTextSelection(from + 2).run();
    } else {
      const text = editor.state.doc.textBetween(from, to, ' ');
      editor.chain().focus().insertContentAt({ from, to }, `((${text}))`).run();
    }
  }

  useEffect(() => {
    if (editor && onStatsChange) {
      onStatsChange({
        words: editor.storage.characterCount.words(),
        characters: editor.storage.characterCount.characters(),
      });
    }
    // Editör hazır olunca bir kez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  useEffect(() => {
    if (!linkMenuOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (linkMenuRef.current && !linkMenuRef.current.contains(e.target as Node)) setLinkMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [linkMenuOpen]);

  const openLinkMenu = useCallback(() => {
    if (!editor) return;
    setLinkUrl(editor.getAttributes('link').href || '');
    setLinkMenuOpen(true);
  }, [editor]);

  function applyLink() {
    if (!editor) return;
    const url = linkUrl.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      const href = /^([a-z][a-z0-9+.-]*:|#|\/)/i.test(url) ? url : `https://${url}`;
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
    setLinkMenuOpen(false);
  }

  function removeLink() {
    editor?.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkMenuOpen(false);
  }

  function triggerImagePick() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file || !editor) return;
      const url = await onImageUploadRef.current(file);
      if (url) editor.chain().focus().setImage({ src: url }).run();
    };
    input.click();
  }

  if (!editor) return <div className="rte-wrap rte-loading">Kalem hazırlanıyor…</div>;

  const block = editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : 'p';

  return (
    <div className={`rte-wrap${quiet ? ' rte-sessiz' : ''}`}>
      <div className="rte-toolbar" role="toolbar" aria-label="Biçim">
        <div className="rte-toolbar-group rte-secim">
          <select
            className="rte-block-select"
            aria-label="Metin biçimi"
            value={block}
            onChange={(e) => {
              const v = e.target.value;
              const chain = editor.chain().focus();
              if (v === 'p') chain.setParagraph().run();
              else chain.setHeading({ level: v === 'h2' ? 2 : 3 }).run();
            }}
          >
            <option value="p">Paragraf</option>
            <option value="h2">Ara başlık</option>
            <option value="h3">Küçük başlık</option>
          </select>
        </div>

        <div className="rte-toolbar-group">
          <ToolbarButton label="Kalın (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
            <b>K</b>
          </ToolbarButton>
          <ToolbarButton label="İtalik (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
            <i>İ</i>
          </ToolbarButton>
        </div>

        <div className="rte-toolbar-group">
          <ToolbarButton label="Madde işaretli liste" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
            •
          </ToolbarButton>
          <ToolbarButton label="Numaralı liste" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
            1.
          </ToolbarButton>
          <ToolbarButton label="Alıntı" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            “ ”
          </ToolbarButton>
          <ToolbarButton label="Ayırıcı (yazıda bir gül olarak görünür)" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
            ❋
          </ToolbarButton>
          <ToolbarButton label="Dipnot — ((metin)) yazıda numaralı dipnota dönüşür" onClick={insertFootnote}>
            x¹
          </ToolbarButton>
        </div>

        <div className="rte-toolbar-group rte-toolbar-group-relative" ref={linkMenuRef}>
          <ToolbarButton label="Bağlantı" active={editor.isActive('link')} onClick={openLinkMenu}>
            Bağlantı
          </ToolbarButton>
          {linkMenuOpen && (
            <div className="rte-link-popover">
              <input
                type="text"
                className="girdi"
                placeholder="https://…"
                value={linkUrl}
                autoFocus
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
                  if (e.key === 'Escape') { e.preventDefault(); setLinkMenuOpen(false); }
                }}
              />
              <div className="rte-link-popover-actions">
                <button type="button" className="dugme dugme-ana" onClick={applyLink}>Ekle</button>
                {editor.isActive('link') && <button type="button" className="dugme" onClick={removeLink}>Kaldır</button>}
                <button type="button" className="dugme" onClick={() => setLinkMenuOpen(false)}>Vazgeç</button>
              </div>
            </div>
          )}
          <ToolbarButton label="Görsel ekle (sürükleyip bırakmak da olur)" onClick={triggerImagePick}>
            Görsel
          </ToolbarButton>
        </div>

        <div className="rte-toolbar-group rte-toolbar-group-push">
          <ToolbarButton label={quiet ? 'Sessiz moddan çık (Esc)' : 'Sessiz mod: her şey çekilir, yalnızca kâğıt ve metin kalır'} onClick={() => setQuiet((v) => !v)}>
            {quiet ? 'Çık' : 'Sessiz mod'}
          </ToolbarButton>
        </div>
      </div>

      <div className="rte-content" onClick={() => setLinkMenuOpen(false)}>
        <EditorContent editor={editor} />
      </div>

      <div className="rte-footer">
        <span>{editor.storage.characterCount.words()} kelime</span>
        {quiet && <button type="button" className="dugme" onClick={() => setQuiet(false)}>Sessiz moddan çık (Esc)</button>}
      </div>
    </div>
  );
}

function ToolbarButton({
  children, onClick, active, disabled, label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`rte-btn${active ? ' rte-btn-active' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={!!active}
    >
      {children}
    </button>
  );
}
