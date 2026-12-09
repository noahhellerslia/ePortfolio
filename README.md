# ePortfolio Website

Noah Hellerslia’s personal ePortfolio: Lattice QCD research, quantum circuit work, and card-game software, presented as an interactive quantum-field visualization.

## Run

```bash
cd ePortfolio-Website
python3 -m http.server 5173
```

Open [http://localhost:5173/](http://localhost:5173/). Hash routes: `#welcome`, `#hub`, `#lattice-qcd`, `#quantum-multiplication`, `#qfirenet`, `#limdd`, `#games`.

## Edit content

- `content.js` — all site copy, links, media paths, alt text, and walkthrough steps
- `artifact-themes.js` — themed field overlays per artifact
- `walkthroughs.js` — guided animated walkthroughs
- `main.js` / `styles.css` — behavior and layout

## Still to add

- Public view-only Canva / Google links for Lattice QCD (current links may require sign-in)
- Confirm permission to republish Mogensen (2014) ACM figures, or link the DOI only
- Golf public link and optional games credits once ready
