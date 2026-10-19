import { sheetById } from "../data";
import { AREA_LABEL, categoriesFor, sheetsForArea } from "../store/focus";
import type { FocusTag, StudyArea } from "../store/types";

/** Choose what a focus session is about: area → sheet → category, plus an optional free-text detail. */
export default function TagPicker({ value, onChange, idPrefix }: { value: FocusTag; onChange: (t: FocusTag) => void; idPrefix: string }) {
  const sheets = sheetsForArea(value.area);
  const sheet = value.sheetId ? sheetById(value.sheetId) : undefined;
  const cats = sheet ? categoriesFor(sheet) : [];

  return (
    <div className="form-grid">
      <div className="field">
        <label htmlFor={idPrefix + "-area"}>Area</label>
        <select
          id={idPrefix + "-area"}
          value={value.area}
          onChange={(e) => {
            const area = e.target.value as StudyArea;
            const first = sheetsForArea(area)[0];
            onChange({ area, sheetId: first?.id, category: undefined, label: value.label });
          }}
        >
          {(Object.keys(AREA_LABEL) as StudyArea[]).map((a) => <option key={a} value={a}>{AREA_LABEL[a]}</option>)}
        </select>
      </div>
      {sheets.length > 0 && (
        <div className="field">
          <label htmlFor={idPrefix + "-sheet"}>Subject / sheet</label>
          <select id={idPrefix + "-sheet"} value={value.sheetId ?? ""} onChange={(e) => onChange({ ...value, sheetId: e.target.value || undefined, category: undefined })}>
            <option value="">General {AREA_LABEL[value.area]}</option>
            {sheets.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </div>
      )}
      {sheet && (
        <div className="field">
          <label htmlFor={idPrefix + "-cat"}>Topic</label>
          <select id={idPrefix + "-cat"} value={value.category ?? ""} onChange={(e) => onChange({ ...value, category: e.target.value || undefined })}>
            <option value="">Whole {sheet.short}</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor={idPrefix + "-label"}>Detail (optional)</label>
        <input type="text" id={idPrefix + "-label"} value={value.label ?? ""} placeholder={value.area === "contest" ? "LeetCode Weekly 472" : "Koko Eating Bananas"} onChange={(e) => onChange({ ...value, label: e.target.value })} />
      </div>
    </div>
  );
}
