# Changelog

All notable changes to EXIF Photo Printer.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.1] - 2026-12-02

### Fixed

- Contact sheet labels lost their first character when trimmed ("023-08-16-DSCF5826").
  Long names now trim from the left with an ellipsis, so the frame number always shows.
- When the exposure line doesn't fit under a thumbnail, whole fields are dropped instead
  of cutting digits, which turned ISO 1000 into "ISO 1". In the MCP screen sheets, the
  capture time no longer prints on top of long exposure lines.
- The "Commercial print safe" help text quoted a 0.25" margin while the Safe margin
  slider defaults to 0.375". It now points at the slider.

## [1.3.0] - 2026-12-02

Built for a real job: a 256-print order at CVS. Retail labs trim an unpublished amount
off every edge, and earlier prints lost their bottom line of EXIF to it. This release
keeps text clear of the trim and gives contact sheets real paper sizes.

### Added

- **Safe margin.** A slider (default 0.375") sets the minimum distance from any text to
  the paper edge. Lab guidance is 0.25"; the extra eighth covers machines that crop more.
- **Print-ready contact sheets.** Choose 8.5x11 or 11x14 paper at 300 DPI, or keep the
  original 56-up screen sheet. Set a minimum thumbnail width and the grid follows from
  it; extra photos go onto more pages rather than shrinking. Letter fits 4×5 at about
  1.8", 11x14 fits 5×7 at about 1.9". Sheets keep a 0.5" safe margin so they also survive
  a crop to 8x10.
- **Export every page.** Contact sheet export writes all pages, not just the first.
- The new settings are saved between launches along with the existing ones.
- MCP: `make_contact_sheets` takes `page_size`, `min_thumb_in` and `safe_in` and also
  writes a single PDF. `make_print` and `make_prints` take `safe_in`.

### Changed

- Portrait photos get a portrait sheet instead of sitting small in a landscape one.
- EXIF type scales with the sheet and never drops below 4.5 pt, the smallest that still
  reads on a retail print.

### Fixed

- The MCP renderer honours EXIF orientation, so rotated camera files print upright.

## [1.2.0] - 2026-09-11

The app stops being only a renderer and starts having an opinion about which photos are
worth printing. Everything it can do is also reachable by an agent over MCP.

### Added

- **Rank by Taste.** Scores every loaded photo on contrast, tonal range, symmetry and
  how centred its single subject is, then sorts the tray best first. Scores stay on each
  photo so contact sheets can print them. Port of
  [ejtaste](https://github.com/ejfox/ejtaste) v1, weights unchanged.
- **Collapse Bursts.** Keeps the best frame of each run of near-identical shots and drops
  the rest. Two frames count as the same shot only when they are close in time *and* look
  alike, so shooting steadily while walking is not mistaken for a burst.
- **Paginated contact sheets.** `generateContactSheets` renders every photo across as many
  sheets as it takes, with continuous rank numbering. Previously anything past the first
  56 frames was silently dropped.
- **Contact sheet options.** `showRank`, `rankOffset`, `title`, and a `dark` theme
  alongside the original paper look.
- **MCP server** (`mcp/`). Ten tools covering the whole path from card to print: card
  import, EXIF, ranking, selection, Finder tagging, contact sheets and single prints.
  See [mcp/README.md](mcp/README.md).
- **Dark-frame detection.** Frames that are dark *and* have no highlights anywhere are
  flagged as featureless, which is what a camera firing inside a bag produces. They are
  excluded from scoring so they cannot skew the population.
- 38 new tests covering scoring, deduplication and pagination.

### Changed

- `generateContactSheet` gained optional rank, title and theme parameters. The existing
  call signature and default appearance are unchanged.

### Notes

- Night photographs survive the dark-frame filter. Fireworks and lit street scenes are
  dark on average but keep their highlights; only frames with no highlight at all are
  discarded. Filtering on average brightness alone throws away real night work.
- The MCP server will not apply a Green Finder tag. Green triggers a publish in this
  workflow, so machine picks are tagged Yellow and a person promotes them.
- `useTasteRanking.ts` and `mcp/ejprint.py` implement the same blend. The TypeScript test
  suite pins its output to values measured from the Python on an identical frame, so the
  two implementations cannot drift apart unnoticed.

## [1.1.1] - 2026-01-26

### Fixed

- Aligned the Tauri bundle version with `package.json`.

## [1.1.0]

### Added

- Modular advanced margin controls for professional printing workflows.

### Changed

- Refined print layout and general UI polish.

## [1.0.2]

### Fixed

- CI workflow corrections and test updates.
- Increased text safety margins so EXIF data is not cut off in commercial printing.

## [1.0.1] - 2025-06-01

First tagged release: drag and drop photos, EXIF borders, multiple print sizes, batch
export at 300 DPI.

[1.2.0]: https://github.com/ejfox/exif-printer-simple/releases/tag/v1.2.0
[1.1.1]: https://github.com/ejfox/exif-printer-simple/releases/tag/v1.1.1
[1.1.0]: https://github.com/ejfox/exif-printer-simple/releases/tag/v1.1.0
[1.0.2]: https://github.com/ejfox/exif-printer-simple/releases/tag/v1.0.2
[1.0.1]: https://github.com/ejfox/exif-printer-simple/releases/tag/v1.0.1
