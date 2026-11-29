import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import NotesPopup from "../components/NotesPopup";

const noop = async () => null;
describe("notes pop-up", () => {
  it("shows the full notes with Copy and Edit", () => {
    const html = renderToStaticMarkup(<NotesPopup title="Sector 85 · plot · 350 sq yd" notes={"Registry case.\nCorner, 24 MTR road."}
      onSave={noop} onClose={() => {}} />);
    expect(html).toContain("Sector 85 · plot · 350 sq yd");
    expect(html).toContain("Registry case.\nCorner, 24 MTR road.");
    expect(html).toContain(">Copy<");
    expect(html).toContain(">Edit<");
    expect(html).not.toContain("<textarea");
  });
  it("opens ready to type when there are no notes", () => {
    const html = renderToStaticMarkup(<NotesPopup title="Mr. Gupta" notes="" onSave={noop} onClose={() => {}} />);
    expect(html).toContain("<textarea");
    expect(html).toContain(">Save<");
    expect(html).not.toContain(">Cancel<");
  });
});
