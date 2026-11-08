/** A piece of a note's document: the same shape Tiptap stores as JSON. */
export interface NoteNode {
  type?: string;
  attrs?: Record<string, any>;
  content?: NoteNode[];
  marks?: { type: string; attrs?: Record<string, any> }[];
  text?: string;
}

export interface Note {
  id: string;
  title: string;
  doc: NoteNode;
  /** Plain text of everything in the note, including code blocks. Used for search. */
  text: string;
  /** Slash-separated path, such as "DSA/Graphs". Empty for the top level. */
  folder: string;
  tags: string[];
  pinned: boolean;
  /** The sheet item this note belongs to, when it was opened from a problem row. */
  itemId?: string;
  /** Other notes linked with [[ ]]. */
  noteLinks: string[];
  /** Sheet items mentioned with @. */
  itemLinks: string[];
  words: number;
  createdAt: number;
  updatedAt: number;
  /** Set when moved to the trash. */
  deletedAt?: number;
  /** Changed here since the last sync. */
  dirty?: boolean;
}

export interface NoteVersion {
  id: string;
  noteId: string;
  at: number;
  title: string;
  doc: NoteNode;
  words: number;
}

export interface StoredImage {
  id: string;
  blob: Blob;
  width: number;
  height: number;
  dirty?: boolean;
}

export const IMAGE_SCHEME = "cci-img:";

export const EMPTY_DOC: NoteNode = { type: "doc", content: [{ type: "paragraph" }] };
