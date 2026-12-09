/* =====================================================================
   content.js — every piece of site copy, link, asset path, and alt text.
   Edit this file to change what the site says; logic lives in main.js.

   Rich text: wherever a "segments" array is accepted, each entry may be
     - a plain string
     - { text, href, title }   an inline link (href "#games" etc. = in-site)
     - { kbd }                 a keyboard key, e.g. { kbd: "Esc" }
     - { strong }              emphasized text
     - { sup }                 superscript, e.g. 2{ sup: "n" }
   ===================================================================== */

window.SITE = {
  meta: {
    siteTitle: "ePortfolio",
    // Shown in the browser tab title.
    ownerName: "Noah Hellerslia",
    tagline: "Computer Science · Quantum Science & Engineering · University of Maryland",
  },

  ui: {
    skipLink: "Skip to content",
    back: "Back",
    showAll: "Show all text",
    begin: "Begin",
    explore: "Explore Artifacts",
    home: "Home",
    previous: "Previous",
    next: "Next",
    welcomeBubble: "Welcome",
    settingsLabel: "Site settings",
    nowViewing: "Now viewing:",
    // Artifact page template and media viewers
    artifact: {
      status: "Status",
      sections: {
        overview: "Overview",
        role: "What I Did / My Role",
        learned: "What I Learned",
        media: "Media & Documents",
        links: "Links",
        credits: "Credits & Collaborators",
      },
      statementLabel: "From my contextual statement",
      figuresLabel: "Figures for this passage",
      figureRef: "Figure {n}: {title}",
      playVideo: "Play video",
      showMedia: "Show all media & documents ({n})",
      hideMedia: "Show less",
      newTab: "(opens in a new tab)",
      enlarge: "Enlarge",
      fullSize: "Full-size image",
      vector: "SVG version",
      viewPdf: "View PDF",
      downloadPdf: "Download PDF",
      openNewTab: "Open in new tab",
      pdfFallback: "This browser can't display the PDF here. Use the links above to open or download it.",
      openVideo: "Open the video file",
      missing: "Not yet available",
      close: "Close",
      previousItem: "Previous image",
      nextItem: "Next image",
      zoomIn: "Zoom to full size",
      zoomOut: "Fit to screen",
      counter: "{i} of {n}",
      navLabel: "Artifact navigation",
      previousTo: "Previous artifact: {title}",
      nextTo: "Next artifact: {title}",
      homeTo: "Back to the hub",
    },
    // Guided walkthrough chrome (step copy lives on each artifact).
    walkthrough: {
      start: "Guided walkthrough",
      startSub: "Interactive 3D visual tour",
      stepsLabel: "{n} steps",
      title: "Guided walkthrough",
      close: "Exit",
      prev: "Back",
      next: "Next",
      done: "Finish",
      prevTour: "Previous: {title}",
      prevTourAria: "Go to {title} guided walkthrough",
      nextTour: "Next: {title}",
      nextTourAria: "Go to {title} guided walkthrough",
      viewPoster: "View research poster",
      progress: "{i} / {n}",
      skipHint: "Esc exits · arrows move between steps",
      exitStep: "Exit",
    },
    toggles: {
      music: { label: "Music" },
      sound: { label: "Sound" },
      reducedMotion: { label: "Reduce motion" },
    },
  },

  /* Background music, played in a shuffled loop when the visitor turns it on. */
  music: [
    "assets/music/atlasaudio-space-space-music-587610.mp3",
    "assets/music/leberch-space-440026.mp3",
    "assets/music/the_mountain-deep-space-587580.mp3",
    "assets/music/leberch-space-ambient-509783.mp3",
  ],

  /* ------------------------------------------------------------------
     Welcome scene. Paragraphs come from content/welcome.md, split into
     shorter paragraphs for the one-at-a-time reveal (wording unchanged).
     ------------------------------------------------------------------ */
  welcome: {
    // First screen: just this greeting and a bubble to click.
    intro: {
      greeting: "Hi, I'm Noah Hellerslia.",
      prompt: "Click to begin.",
    },
    heading: "Welcome to my ePortfolio",
    paragraphs: [
      [
        "I am a student at the University of Maryland majoring in computer science with a minor in quantum science and engineering. I hope to pursue a career as a quantum algorithm developer, and plan to attend graduate school for quantum computing to strive towards this goal.",
      ],
      [
        "In the 2025-2026 academic year, I conducted research with a quantum computing club called Do Quantum @ UMD. During the summer of 2026, I participated in a high-performance computing research internship focused on Lattice Quantum Chromodynamics under Dr. Martha Constantinou, and I learned how to contribute to research in a team by using my computer science background.",
      ],
      [
        "During the 2026-2027 school year, I am working on an IonQ Quantum Machine Learning project with the App Dev club at UMD. I am also working in a small team under the Quantum Computing Research Society at UMD, investigating optimization of quantum arithmetic primitives such as constant multiplication and weighted addition.",
      ],
      [
        "My coursework supports my quantum computing career goals, as I am currently taking a quantum mechanics course and will take a quantum algorithm course in Spring 2027.",
      ],
      [
        "Outside of my academic interests, I enjoy hiking, playing soccer, spikeball, and badminton, and playing ",
        { text: "card games such as poker", href: "#games", title: "See my card-game projects" },
        ".",
      ],
    ],
  },

  /* ------------------------------------------------------------------
     Hub scene. Bubble labels and preview text come from each artifact's
     shortTitle, title, and teaser below.
     ------------------------------------------------------------------ */
  hub: {
    heading: "Explore the field",
    intro: "Each stable excitation holds one artifact. Choose one to explore.",
    // Shown in the preview line until a bubble is hovered or focused.
    hint: "Hover over or focus a bubble to preview it. Arrow keys move between bubbles.",
  },

  /* ------------------------------------------------------------------
     Artifacts, in navigation order (Previous / Next follow this order).

     Each artifact page shows, in order:
       title, teaser, status       header (+ Guided walkthrough button)
       overview + statement.descriptive   Overview (full paragraph)
       role                         What I Did / My Role (list)
       statement.analytical         What I Learned (full paragraph)
       media                        Media & Documents, in groups:
                                      { heading, badge, note, items: [...] }
       links                        Links: { label, url, note }
       credits                      Credits & Collaborators (list)
     Optional: cta { label, url }   a prominent button in the header.

     The two statement paragraphs are the verbatim contextual statements
     (UMD_ePortfolio_Five_Contextual_Statements.docx); only links,
     superscripts, and figure markers were added for the web.

     Figure markers: a { see: "media-id" } segment placed right after the
     sentence that talks about a figure shows a small numbered marker
     there, and the figure itself beside the paragraph (below it on narrow
     screens). The id may name any media item (give it an `id`) or an
     entry in `details`: extra figures, such as crops of a poster, that
     appear only beside the text.

     Media item types:
       image    { src, thumb?, size: [w, h], vector?, wide?, title, alt, caption, source? }
                  thumb is a lighter preview; the lightbox and download use src.
                  wide: true puts the figure under the statement at full width
                  (for long diagrams that shouldn't sit in the side column).
       pdf      { src, preview?, size?, title, alt, caption }
       video    { src, poster, size, title, alt, caption }
       missing  { path, title, note }  a labeled placeholder for a file
                  that has not been added yet (path is where to put it)
     ------------------------------------------------------------------ */
  artifacts: [
    {
      id: "lattice-qcd",
      shortTitle: "Lattice QCD",
      title: "Analyzing Matter: Pion and Kaon Lattice QCD",
      teaser: "Summer 2026 HPC internship: finding reliable signals in pion and kaon three-point functions.",
      status: "Completed summer research. The poster's methods and results are team contributions.",
      walkthrough: [
        {
          visual: "vacuum-empty",
          title: "Empty space?",
          body: "At first glance, nothing seems to be here.",
        },
        {
          visual: "vacuum-fluctuate",
          title: "The restless vacuum",
          body: "Even “empty” space has quantum fluctuations—activity that appears, fades, and reappears.",
        },
        {
          visual: "lattice-grid",
          title: "Lattice QCD",
          body: "Physicists simulate those fields on a spacetime lattice: a grid of sites and links called Lattice Quantum Chromodynamics.",
        },
        {
          visual: "mentor",
          title: "Summer research",
          body: "In Summer 2026 I joined an HPC REU with Dr. Martha Constantinou, who studies hadron structure with Lattice QCD.",
        },
        {
          visual: "pion-sim",
          title: "Simulating pions",
          body: "Particles are simulated in a lattice with frozen quantum fields.",
        },
        {
          visual: "noise-map",
          title: "How noisy is the data?",
          body: "She needed clearer limits on the data she generated. I mapped noise by momentum so the team could see which signals were trustworthy.",
        },
        {
          visual: "learned",
          title: "What I learned",
          body: "Even within very technical research projects, I can contribute by building a basic understanding of the work and applying my computer science skills to address problems.",
        },
      ],
      overview:
        "Summer 2026 high-performance computing research at Temple University, analyzing pion and kaon Euclidean correlators to extract reliable ground-state signals.",
      statement: {
        descriptive: [
          "In Summer 2026, I participated in a high-performance computing research internship at Temple University under Dr. Martha Constantinou, collaborating on the analysis of Lattice Quantum Chromodynamics (QCD) simulations. Our research analyzed pion and kaon three-point functions from Euclidean correlation data. We organized ratios by momentum, insertion time, and quark separation, then used statistical analysis and plots to identify reliable ground-state signals. In the presentations and poster included in this portfolio, we describe jackknife resampling across 1,198 configurations per quark-separation momentum setting,",
          { see: "qcd-jackknife" },
          " weighted plateau fitting over selected time windows,",
          { see: "qcd-plateau" },
          " and the use of parity symmetry to combine positive and negative displacements.",
          { see: "qcd-parity" },
          " We also classified combinations of momentum transfers according to signal quality. Higher momentum transfers generally correspond to worse signal quality, however Dr. Martha Constantinou wanted to know how much noise associated with the double ratios for each starting momenta and change in momenta.",
          { see: "qcd-signal-table" },
          " The final visualizations summarize an analytical pipeline applied to tens of millions of simulated data points, with contributions from the research team.",
        ],
        analytical: [
          "This internship taught me how computer science skills can support a physics problem whose answer depends on careful statistical interpretation. Working with large datasets demanded organization, reproducible computation, and an understanding of why each processing step was necessary. For example, a visually appealing graph was not enough: the chosen fitting range, the behavior of real and imaginary components,",
          { see: "qcd-real-imaginary" },
          " and the uncertainty attached to measurements affected whether a result was scientifically meaningful. I also learned to recognize when higher momentum made the signal too noisy to support a confident conclusion.",
          { see: "qcd-signal" },
          " Teamwork with specialized physics researchers was equally valuable. I practiced explaining data-processing choices, discussing unexpected plots, and adapting my work to a shared scientific goal. The artifacts demonstrate numerical analysis, research communication, and the discipline required to turn raw computation into evidence.",
        ],
      },
      // Details cropped from the research poster, shown beside the statement.
      details: [
        {
          id: "qcd-jackknife",
          type: "image",
          src: "assets/lattice-qcd/details/jackknife.jpg",
          size: [515, 220],
          title: "Jackknife resampling",
          alt: "Diagram from the poster: a data box holding samples d1 to d4 branches into multiple jackknife resamples D1 to D4, each leaving one sample out.",
          caption: "Detail from the research poster: the data are split into jackknife resamples, each leaving one configuration out, to estimate statistical errors.",
        },
        {
          id: "qcd-plateau",
          type: "image",
          src: "assets/lattice-qcd/details/plateau-windows.jpg",
          size: [445, 660],
          title: "Plateau-fit windows",
          alt: "Grid of poster plots of the real and imaginary ratio against insertion time for a pion, with a shaded green band from t = 4 to 8 on each plot.",
          caption: "Detail from the research poster: ratio versus insertion time for a pion; the shaded band marks the time window used for ground-state plateau fitting.",
        },
        {
          id: "qcd-parity",
          type: "image",
          src: "assets/lattice-qcd/details/parity-ratio.jpg",
          size: [490, 695],
          title: "Parity folding",
          alt: "Poster excerpt with the symmetric and antisymmetric folding formulas above a plot of the averaged real ratio against quark separation for momenta from −5 to 5.",
          caption: "Detail from the research poster: positive and negative displacements folded into symmetric (real) and antisymmetric (imaginary) parts, giving the averaged ratio for a kaon strange quark.",
        },
        {
          id: "qcd-real-imaginary",
          type: "image",
          src: "assets/lattice-qcd/details/real-imaginary.jpg",
          size: [695, 320],
          title: "Real and imaginary components",
          alt: "Two poster plots of plateau values against z/a for a pion: the real part peaks sharply at zero, while the imaginary part is antisymmetric around zero.",
          caption: "Detail from the research poster (Final Results): plateau values for a pion with final momentum ±1, real part (left) and imaginary part (right).",
        },
        {
          id: "qcd-signal",
          type: "image",
          src: "assets/lattice-qcd/details/signal-quality.jpg",
          size: [1200, 463],
          title: "Signal quality by momentum",
          alt: "Two poster grids, kaon and pion, of final momentum against change in momentum, with cells colored green, orange, or red by how noisy the signal is; red cells cluster at higher momenta.",
          caption: "Detail from the research poster: momentum combinations colored by noisy proportion (green at most ¼, orange between ¼ and ½, red at least ½).",
        },
      ],
      role: [
        "Collaborated on the numerical and statistical analysis of Lattice QCD simulation data.",
        "Organized ratios by momentum transfer, insertion time, and quark separation.",
        "Examined jackknife estimates, weighted plateau-fit windows, parity folding, and signal-quality classifications.",
        "Co-authored the research poster with Oliver Trapp and Dr. Martha Constantinou.",
      ],
      media: [
        {
          heading: "Research poster",
          items: [
            {
              type: "image",
              src: "assets/lattice-qcd/qcd-poster.png",
              thumb: "assets/lattice-qcd/thumbs/qcd-poster.jpg",
              size: [2200, 2934],
              title: "Lattice Quantum Chromodynamics of Pion and Kaon Three Point Functions",
              alt: "Full research poster with navy section headings, collaborators, Lattice QCD methodology, plateau plots, and signal-quality maps for pion and kaon data.",
              caption: "Research poster, Summer 2026; Oliver Trapp, Martha Constantinou, and Noah Hellerslia.",
            },
          ],
        },
        {
          heading: "Signal-quality table",
          note: "A working table from the internship, for the pion with the ig5 scalar operator. Each row is a z-momentum (pz) and each column a change in momentum, written {x, y}. Every cell holds ratio-versus-z/a plots: real part on the left, imaginary part on the right; the top pair spans z/a from −16 to 16, and the bottom pair averages +z and −z over |z/a| from 0 to 16. The colour reports how many points have error bars that cross zero early in the graph: green for a quarter or fewer, orange for a quarter to a half, red for more than half. Red gathers toward larger momenta, where the signal is too noisy to support a confident conclusion. The poster's signal-quality maps summarize tables like this one; open the PDF to zoom into individual plots.",
          items: [
            {
              id: "qcd-signal-table",
              type: "image",
              src: "assets/lattice-qcd/details/signal-quality-table.jpg",
              thumb: "assets/lattice-qcd/thumbs/signal-quality-table.jpg",
              size: [4050, 4170],
              title: "Pion signal quality by momentum (ig5 scalar operator)",
              alt: "Table of small ratio-versus-z/a plots, nine change-in-momentum columns by six z-momentum rows, each cell colored green, orange, or red; green dominates the upper left and red the lower right.",
              caption: "Every momentum combination we classified: rows are z-momentum, columns are change in momentum, and the colour shows how often error bars cross zero (green ¼ or less, orange ¼ to ½, red more than ½).",
            },
          ],
        },
        {
          heading: "Documents",
          items: [
            {
              type: "pdf",
              src: "assets/lattice-qcd/qcd-poster.pdf",
              title: "Research poster (PDF)",
              alt: "PDF version of the same QCD poster.",
              caption: "Full-resolution research poster.",
            },
            {
              type: "pdf",
              src: "assets/lattice-qcd/signal-quality-table-ig5.pdf",
              title: "Signal-quality table (PDF)",
              alt: "One-page PDF of the pion ig5 scalar operator signal-quality table with its figure caption.",
              caption: "The full table with every plot at full resolution (about 19 MB).",
            },
          ],
        },
      ],
      links: [
        // TODO: these are Canva / Google "edit" links; replace with public view-only links if visitors can't open them.
        {
          label: "Research presentation",
          url: "https://www.canva.com/design/DAHQllatmHg/h4zQpKln6RFPhfzVgbniEg/edit",
          note: "Canva; may ask you to sign in or request access.",
        },
        {
          label: "Original poster presentation source",
          url: "https://docs.google.com/presentation/d/1lv8PDF8TlpqsGz9ujNcyhOnBlEefK4wJ/edit",
          note: "Google Slides; may ask you to sign in or request access.",
        },
      ],
      credits: [
        "Poster authors: Oliver Trapp, Martha Constantinou, and Noah Hellerslia.",
        "Research mentor: Dr. Martha Constantinou, Temple University.",
        "Group and computing-facility acknowledgements, including NSF and DOE support, are printed on the poster.",
      ],
    },
    {
      id: "quantum-multiplication",
      shortTitle: "Constant Multiplication",
      title: "Reassessing Arithmetic: Mogensen's Constant Multipliers",
      teaser: "Re-examining reversible constant multipliers under modern gate decompositions.",
      status: "An analytical baseline and benchmarking plan, not a new or measured improved multiplier.",
      walkthrough: [
        {
          visual: "quantum-computer",
          title: "Why quantum computers?",
          body: "Future quantum computers may solve problems that strain classical machines—if we can build efficient circuits for them.",
        },
        {
          visual: "algorithms",
          title: "Arithmetic inside algorithms",
          body: "Many promising algorithms need arithmetic primitives. Constant multiplication shows up again and again in those circuits.",
        },
        {
          visual: "mogensen",
          title: "Mogensen’s multipliers",
          body: "Torben Ægidius Mogensen’s 2014 paper builds garbage-free reversible multipliers from Mealy-machine state transitions.",
        },
        {
          visual: "team-search",
          title: "Looking for improvements",
          body: "My team wanted better constant-multiplication methods. We found Mogensen’s construction and asked whether we could improve on it.",
        },
        {
          visual: "modern-bounds",
          title: "A fairer baseline",
          body: "We formalized modern gate decompositions to derive more accurate resource bounds for his circuits—before claiming any new algorithm.",
        },
        {
          visual: "in-progress",
          title: "Still building",
          body: "We are now exploring and developing ways to improve the original method. That work is unfinished; we hope for publishable results by May 2027.",
        },
        {
          visual: "learned",
          title: "What I learned",
          body: "Re-evaluating old research papers may bring about unexpected positive results. Understanding why an approach works and why it is limited allows improvements to be found.",
        },
      ],
      overview:
        "Research with UMD's Quantum Computing Research Society on reversible constant multiplication, re-examining the resource cost of Torben Ægidius Mogensen's 2014 Mealy-machine multipliers rather than proposing a new arithmetic method.",
      statement: {
        descriptive: [
          "With UMD's Quantum Computing Research Society, I have studied reversible constant multiplication and weighted addition. This artifact combines circuit figures from Torben Ægidius Mogensen's 2014 paper with our December 2026 working memo on modern resource estimates for his Mealy-machine-based constant multipliers. Figure 3 of the original paper shows a multiplication-by-five state-transition circuit, including multi-controlled Toffoli gates;",
          { see: "mogensen-fig3" },
          " Figure 5 illustrates how four such bit slices form a complete multiplier.",
          { see: "mogensen-fig5" },
          " Mogensen's construction avoids garbage outputs, but its original cost model assigns rapidly increasing costs to additional controls. Our memo reexamines those high-level gates using modern decomposition techniques and distinguishes the requirements of CNOT counts, T counts, circuit depth, and clean or borrowed ancilla workspace. The memo establishes a fairer analytical baseline for future work.",
        ],
        analytical: [
          "This research has taught me that evaluating a quantum algorithm requires as much attention to the implementation model as to the arithmetic itself. Decomposing an apparently single wide Toffoli into a fault-tolerant gate set can require many gates and temporary workspace.",
          { see: "illustrative-mcx" },
          " Modern methods can replace the exponential scaling assumed in the older elementary-cost model with conditional polynomial upper bounds for the unchanged circuits. That correction is important, but it is not itself a newly invented multiplier or a demonstrated speedup. To make a credible improvement, my team must compare circuits under consistent gate sets and qubit budgets, verify the reversible carry relation, and ensure that borrowed wires are restored even for superposition inputs. We also need compiled counts and depth measurements before making empirical claims. This artifact demonstrates developing skills in literature analysis, mathematical reasoning, resource accounting, and the research integrity necessary to distinguish a useful new baseline from a completed algorithmic contribution.",
        ],
      },
      role: [
        "Studied Mogensen's Mealy-machine constant multipliers and their multi-controlled Toffoli gates.",
        "Examined how modern decompositions and clean or borrowed ancilla assumptions affect CNOT count, T count, circuit depth, and width.",
        "Contributed to our December 2026 working memo on a modern resource baseline for these circuits.",
      ],
      media: [
        {
          heading: "Figures from Mogensen (2014)",
          // TODO: confirm permission to republish these ACM figures publicly (or link to the DOI only).
          note: [
            "Reproduced with attribution from T. Æ. Mogensen, “Garbage-Free Reversible Multipliers for Arbitrary Constants,” ACM JETC (2014), ",
            { text: "doi:10.1145/2629515", href: "https://doi.org/10.1145/2629515" },
            ".",
          ],
          items: [
            {
              id: "mogensen-fig3",
              type: "image",
              src: "assets/constant-multiplication/mogensen-fig3-state-transition.png",
              size: [960, 332],
              title: "Figure 3: state transition for multiplication by five",
              alt: "Mogensen 2014 Figure 3: four-wire reversible state-transition circuit for multiplication by five with multiple filled and open control dots and target-plus symbols.",
              caption: "Original paper, Figure 3 (page 4): the multiplication-by-five reversible Mealy-machine state-transition circuit.",
              source: "Mogensen (2014), ACM JETC",
            },
            {
              id: "mogensen-fig5",
              type: "image",
              src: "assets/constant-multiplication/mogensen-fig5-four-bit-multiplier.png",
              size: [1564, 472],
              title: "Figure 5: four-bit multiplier by five",
              alt: "Mogensen 2014 Figure 5: chained four-slice multiplier-by-five reversible circuit with multi-controlled gates across several wires.",
              caption: "Original paper, Figure 5 (page 5): a four-bit multiplication-by-five circuit assembled by chaining bit slices.",
              source: "Mogensen (2014), ACM JETC",
            },
            {
              type: "image",
              src: "assets/constant-multiplication/mogensen-fig4-transition-table.png",
              size: [756, 832],
              title: "Figure 4: transition table (reference)",
              alt: "Expanded reversible transition table for multiplication by five, including input bits and next-state/output bit columns.",
              caption: "Figure 4 is the expanded transition table, not a circuit; included for reference.",
              source: "Mogensen (2014), ACM JETC",
            },
          ],
        },
        {
          heading: "Illustrative diagram",
          badge: "Illustrative",
          items: [
            {
              id: "illustrative-mcx",
              type: "image",
              src: "assets/constant-multiplication/illustrative-clean-ancilla-mcx.svg",
              size: [5350, 590],
              wide: true,
              title: "Multi-controlled X with a clean ancilla",
              alt: "A three-controlled NOT on controls a, b, c and target t, with clean ancilla q, drawn as one long five-wire Clifford+T circuit: a decomposed Toffoli computes a AND b into q, a second flips t conditioned on q and c, and the first is repeated to clear q.",
              caption: "An illustrative clean-ancilla decomposition of a three-controlled X into Clifford+T gates: compute q ⊕= ab, apply t ⊕= qc, then uncompute q. This drawing uses 18 CNOT, 21 T or T†, and 6 H gates plus one clean ancilla. Not a Mogensen figure, a claimed optimal decomposition, or a measured resource result.",
            },
          ],
        },
        {
          heading: "Documents",
          items: [
            {
              type: "pdf",
              src: "assets/constant-multiplication/Mogensen_Resource_Baseline_Revised.pdf",
              preview: "assets/constant-multiplication/thumbs/mogensen-resource-baseline.jpg",
              size: [695, 900],
              title: "Working memo: modern resource estimates (December 2026)",
              alt: "First page of the revised Mogensen resource-baseline memo with gate counts and comparisons.",
              caption: "Revised resource baseline for Mogensen’s constant-multiplication circuits, with modern gate accounting.",
            },
          ],
        },
      ],
      links: [
        {
          label: "Mogensen (2014), Garbage-Free Reversible Multipliers for Arbitrary Constants",
          url: "https://doi.org/10.1145/2629515",
          note: "The original paper, via its DOI.",
        },
      ],
      credits: [
        [
          "Source circuits: Torben Ægidius Mogensen, “Garbage-Free Reversible Multipliers for Arbitrary Constants,” ACM Journal on Emerging Technologies in Computing Systems (2014), ",
          { text: "doi:10.1145/2629515", href: "https://doi.org/10.1145/2629515" },
          ".",
        ],
        "Working memo: my team in UMD's Quantum Computing Research Society, December 2026.",
        "The illustrative diagram is a teaching example, not a figure from the paper.",
      ],
    },
    {
      id: "qfirenet",
      shortTitle: "QFireNet",
      title: "Reconstructing Models: QFireNet Quantum Circuits",
      teaser: "Hybrid quantum–classical wildfire segmentation, rebuilt from the original papers.",
      status: "In progress. Circuit implementations and diagnostics are done; improved segmentation accuracy is not yet established.",
      walkthrough: [
        {
          visual: "qml-edge",
          title: "Why quantum ML?",
          body: "Quantum machine learning might capture patterns that classical models struggle with—if the circuits and encodings are chosen carefully.",
        },
        {
          visual: "wildfire",
          title: "Spotting wildfires",
          body: "Finding fires in satellite imagery helps people respond faster. Machine learning is already a common tool for that job.",
        },
        {
          visual: "qfirenet-goal",
          title: "What QFireNet tries",
          body: "QFireNet explores a hybrid quantum–classical path for wildfire segmentation with AppDev’s IonQ team at UMD.",
        },
        {
          visual: "rebuild",
          title: "Rebuilding from papers",
          body: "I reconstructed QB-Net and QuFeX circuits from the original papers and compared them with earlier QFireNet adapters.",
        },
        {
          visual: "audit",
          title: "Encoding and parameters",
          body: "I audited encodings and parameter counts—finding stored angles the readout cannot always see—so efficiency claims stay grounded.",
        },
        {
          visual: "next-experiments",
          title: "What’s next",
          body: "Matched experiments are prepared next. Implementation is done; improved segmentation accuracy is not yet established.",
        },
        {
          visual: "learned",
          title: "What I learned",
          body: "Reading papers closely, implementing faithfully, and separating finished engineering from untested performance claims.",
        },
      ],
      overview:
        "A 2026–2027 project with AppDev's IonQ team at UMD on hybrid quantum–classical wildfire segmentation. The December 2, 2026 progress report documents paper-grounded circuits, encoding diagnostics, parameter audits, and experiment infrastructure, not demonstrated new performance.",
      statement: {
        descriptive: [
          "During the 2026–2027 academic year, I have been working with AppDev's IonQ team at UMD on QFireNet, a hybrid quantum–classical approach to wildfire segmentation. My December 2026 progress report and accompanying circuit diagrams document a comparison between earlier QFireNet quantum bottlenecks and implementations reconstructed from the original QB-Net/HiQC and QuFeX papers.",
          { see: "qfirenet-progress-report" },
          " The earlier circuits encode compressed feature channels as rotation angles,",
          { see: "previous-qbnet" },
          " whereas the paper-grounded QB-Net circuit prepares a normalized 4-by-4 spatial patch as amplitudes on four qubits.",
          { see: "original-qbnet" },
          " I also examined QuFeX's shared two-qubit U1 and U2 blocks, its coherent CZ connections, and the difference between a single eight-qubit filter",
          { see: "original-qufex-8-qubit" },
          " and two independent four-qubit filters.",
          { see: "qufex-filters-and-blocks" },
          " Together, these diagrams show the design decisions needed to reproduce research architectures faithfully.",
        ],
        analytical: [
          "This work has strengthened my ability to read research papers closely, implement circuits, and design comparisons that account for hidden assumptions. An architecture's behavior depends not only on its gates but also on its input encoding, parameter sharing, measurements, and surrounding classical layers. My parameter audit illustrates the importance of that distinction: in a studied four-qubit, two-layer earlier QB-Net circuit, 24 stored angles correspond to at most 20 directions visible to the selected measurements.",
          { see: "previous-qbnet" },
          { see: "qfirenet-audit-heatmap" },
          " Similarly, a studied eight-qubit, one-layer earlier QuFeX circuit has 16 stored angles but 12 generic locally observable directions.",
          { see: "previous-qufex" },
          " These findings challenge efficiency claims based only on quantum parameter counts.",
          { see: "qfirenet-audit-table" },
          " The report documents implemented circuits, encoding diagnostics, and preparation for controlled experiments;",
          { see: "qfirenet-progress-report" },
          " it does not establish that the newly reconstructed circuits improve segmentation accuracy. Distinguishing completed implementation work from untested performance claims is a central research skill I am developing.",
        ],
      },
      role: [
        "Reconstructed the QB-Net/HiQC and QuFeX circuits from the original papers and compared them with earlier QFireNet adapters.",
        "Studied input encoding, entanglement, parameter sharing, Pauli-Z readout, and whole-model parameter counts.",
        "Documented the work in my December 2026 progress report and its accompanying circuit diagrams.",
      ],
      // Figures from the progress report (section 4), shown beside the statement.
      details: [
        {
          id: "qfirenet-audit-heatmap",
          type: "image",
          src: "assets/qfirenet/details/audit-heatmap.jpg",
          size: [1500, 515],
          title: "Which stored angles the readout can see",
          alt: "Two heatmaps of output sensitivity for each rotation angle (θ, ϕ, λ) on qubits q0 to q3 of the earlier two-layer QB-Net circuit. Every slot is clearly nonzero except the four layer-2 ϕ angles, which are approximately zero.",
          caption: "From the progress report: in the earlier four-qubit, two-layer QB-Net circuit, the four final-layer ϕ angles have essentially zero effect on the measured outputs, so 24 stored angles leave at most 20 visible directions.",
        },
        {
          id: "qfirenet-audit-table",
          type: "image",
          src: "assets/qfirenet/details/audit-table.jpg",
          size: [1530, 450],
          title: "Stored angles versus readout bound",
          alt: "Table from the progress report listing six circuit configurations with their stored angle counts, readout bounds, and reasons, for example legacy QB-Net 24 stored and at most 20 visible, and legacy QuFeX 16 stored and at most 12 visible.",
          caption: "From the progress report: for each circuit, how many angles are stored and an upper bound on how many the Pauli-Z readout can detect. These are upper bounds, not proof of independent directions or of an accuracy gain from pruning.",
        },
      ],
      media: [
        {
          heading: "Side-by-side comparisons",
          note: "Composite sheets assembled from the individual diagrams below, for side-by-side viewing.",
          items: [
            {
              type: "image",
              src: "assets/qfirenet/circuit-comparisons.png",
              thumb: "assets/qfirenet/thumbs/circuit-comparisons.jpg",
              size: [3360, 2605],
              title: "Earlier adapters versus paper-grounded circuits",
              alt: "Four-panel side-by-side summary showing prior QB-Net and QuFeX adapter circuits versus reconstructed paper-grounded counterparts.",
              caption: "Earlier QFireNet circuit adaptations next to the paper-grounded QB-Net and QuFeX reconstructions.",
            },
            {
              id: "qufex-filters-and-blocks",
              type: "image",
              src: "assets/qfirenet/qufex-filters-and-blocks.png",
              thumb: "assets/qfirenet/thumbs/qufex-filters-and-blocks.jpg",
              size: [3360, 2605],
              title: "QuFeX filters and blocks",
              alt: "Composite of two independent four-qubit QuFeX filter circuits and U1/U2 two-qubit component circuits.",
              caption: "QuFeX Qu-Net 4(2) uses two independent four-qubit filters; the U1 and U2 blocks show their internal operations.",
            },
          ],
        },
        {
          heading: "Earlier QFireNet adapters",
          items: [
            {
              id: "previous-qbnet",
              type: "image",
              src: "assets/qfirenet/previous-qbnet.png",
              vector: "assets/qfirenet/previous-qbnet.svg",
              size: [2048, 882],
              title: "Earlier QFireNet QB-Net adaptation",
              alt: "Four-wire circuit showing earlier RY embedding, U3 parameterized gates and CNOT ladder across two layers.",
              caption: "Circuit diagram from my December 2026 progress report; an explanatory comparison, not an outcome plot.",
            },
            {
              id: "previous-qufex",
              type: "image",
              src: "assets/qfirenet/previous-qufex.png",
              vector: "assets/qfirenet/previous-qufex.svg",
              size: [2048, 1244],
              title: "Earlier QFireNet QuFeX adaptation",
              alt: "Eight-wire legacy QuFeX circuit showing RZ, RX, RY gates and entangling operations.",
              caption: "Circuit diagram from my December 2026 progress report; an explanatory comparison, not an outcome plot.",
            },
          ],
        },
        {
          heading: "Reconstructed from the original papers",
          note: "My reconstructions of the published designs, distinct from the papers' own figures.",
          items: [
            {
              id: "original-qbnet",
              type: "image",
              src: "assets/qfirenet/original-qbnet.png",
              vector: "assets/qfirenet/original-qbnet.svg",
              size: [2047, 960],
              title: "QB-Net / HiQC, reconstructed",
              alt: "Four-wire circuit beginning with amplitude state preparation then H, RY and RZ gates and ordered CNOT ring.",
              caption: "A normalized 4×4 patch prepared as amplitudes on four qubits, then H, RY, and RZ on each qubit and an ordered CNOT ring.",
            },
            {
              id: "original-qufex-8-qubit",
              type: "image",
              src: "assets/qfirenet/original-qufex-8-qubit.png",
              vector: "assets/qfirenet/original-qufex-8-qubit.svg",
              size: [2048, 1849],
              title: "QuFeX Qu-Net 8(1), reconstructed",
              alt: "One eight-qubit QuFeX circuit with shared U1/U2 blocks and coherent CZ connections.",
              caption: "A single eight-qubit filter with shared U1/U2 blocks and coherent CZ connections.",
            },
            {
              type: "image",
              src: "assets/qfirenet/original-qufex-4-qubit-filter-1.png",
              vector: "assets/qfirenet/original-qufex-4-qubit-filter-1.svg",
              size: [2046, 1166],
              title: "QuFeX Qu-Net 4(2), filter 1, reconstructed",
              alt: "First independent four-qubit QuFeX filter using RY encoding and U1/U2 blocks.",
              caption: "The first of two independent four-qubit filters, using RY encoding.",
            },
            {
              type: "image",
              src: "assets/qfirenet/original-qufex-4-qubit-filter-2.png",
              vector: "assets/qfirenet/original-qufex-4-qubit-filter-2.svg",
              size: [2048, 1053],
              title: "QuFeX Qu-Net 4(2), filter 2, reconstructed",
              alt: "Second independent four-qubit QuFeX filter with H plus RZ encoding and altered U1/U2 ordering.",
              caption: "The second independent four-qubit filter, with H and RZ encoding and a changed U1/U2 order.",
            },
            {
              type: "image",
              src: "assets/qfirenet/qufex-u1-block.png",
              vector: "assets/qfirenet/qufex-u1-block.svg",
              size: [1166, 726],
              title: "QuFeX U1 block",
              alt: "Two-wire block showing an RX on the first qubit and an RZ on the second followed by CNOT.",
              caption: "The two-qubit U1 component: RX, RZ, then CNOT.",
            },
            {
              type: "image",
              src: "assets/qfirenet/qufex-u2-block.png",
              vector: "assets/qfirenet/qufex-u2-block.svg",
              size: [1166, 726],
              title: "QuFeX U2 block",
              alt: "Two-wire block showing an RX on the first qubit and an RY on the second followed by CNOT.",
              caption: "The two-qubit U2 component: RX, RY, then CNOT.",
            },
          ],
        },
        {
          heading: "Documents",
          items: [
            {
              id: "qfirenet-progress-report",
              type: "pdf",
              src: "assets/qfirenet/qfirenet_progress.pdf",
              preview: "assets/qfirenet/thumbs/qfirenet-progress-page1.jpg",
              size: [695, 900],
              title: "Research progress report (December 2, 2026)",
              alt: "First page of the six-page QFireNet research progress report: title, research direction, a table of completed workstreams, and the main conclusions so far.",
              caption: "Six pages: the reconstructed QB-Net/HiQC and QuFeX circuits, how classical features are encoded for each, effective parameter counts under Pauli-Z readout, whole-model parameter accounting, and the matched experiments prepared next. It documents implementation and structural findings; it does not report a segmentation improvement.",
            },
          ],
        },
      ],
      links: [
        {
          label: "HiQC (QB-Net) paper: Xu, Zhao & Li (2025)",
          url: "https://doi.org/10.1007/s42484-025-00321-0",
          note: "The original QB-Net design, via its DOI.",
        },
        {
          label: "QuFeX paper: Jain & Kalev, arXiv:2501.13165v2",
          url: "https://arxiv.org/abs/2501.13165v2",
          note: "The original QuFeX design on arXiv.",
        },
      ],
      credits: [
        "QFireNet: AppDev's IonQ team at UMD, 2026–2027.",
        [
          "QB-Net design: Xu, Zhao & Li, HiQC (2025), ",
          { text: "doi:10.1007/s42484-025-00321-0", href: "https://doi.org/10.1007/s42484-025-00321-0" },
          ".",
        ],
        ["QuFeX design: Jain & Kalev, ", { text: "arXiv:2501.13165v2", href: "https://arxiv.org/abs/2501.13165v2" }, "."],
        "The circuit drawings here are my reconstructions, distinct from the papers' own figures.",
      ],
    },
    {
      id: "limdd",
      shortTitle: "LIMDD",
      title: "Extending Simulation: T Gates in LIMDDs",
      teaser: "Could T gates let decision diagrams merge more nodes, and what would it cost?",
      status: "A theoretical investigation presented in May 2026. No measured simulation speedup is claimed.",
      walkthrough: [
        {
          visual: "algorithmists",
          title: "Quantum algorithm work",
          body: "Quantum algorithm scientists design circuits that a quantum computer could run and ask how it performs better than classical algorithms.",
        },
        {
          visual: "simulators",
          title: "Why simulators?",
          body: "Until large fault-tolerant machines exist, classical simulators let us test ideas, debug circuits, and understand algorithms.",
        },
        {
          visual: "sim-limits",
          title: "Hard limits",
          body: "A full state vector grows as 2ⁿ amplitudes. Naive simulation hits a wall as qubit counts rise.",
        },
        {
          visual: "limdd-compress",
          title: "LIMDD compression",
          body: "Local Invertible Map Decision Diagrams can share equivalent subgraphs, so some states need far fewer nodes than 2ⁿ.",
        },
        {
          visual: "t-gate",
          title: "Our question",
          body: "My team asked whether adding the non-Clifford T gate could enable more merges—and how much harder stabilizer search becomes.",
        },
        {
          visual: "symposium",
          title: "Sharing the work",
          body: "We presented slides and a poster at the Do Quantum × Math Quantum Symposium in May 2026.",
        },
        {
          visual: "learned",
          title: "What I learned",
          body: "Theoretical care, teamwork, and clear diagrams matter. Playing to each teammate’s strengths and tackling problems systematically can yield satisfying results.",
        },
      ],
      overview:
        "A 2025–2026 Do Quantum @ UMD theoretical-track project on Local Invertible Map Decision Diagrams for classical simulation of quantum states, and on whether the non-Clifford T gate could be included among the local maps.",
      statement: {
        descriptive: [
          "During the 2025–2026 academic year, I joined the theoretical research track of Do Quantum @ UMD, where my team studied Local Invertible Map Decision Diagrams (LIMDDs) for classical simulation of quantum circuits. Representing an n-qubit state as a complete state vector generally requires 2",
          { sup: "n" },
          " amplitudes, while a decision diagram can compress repeated or equivalent portions of that representation.",
          { see: "limdd-merge-steps" },
          " We investigated whether including the non-Clifford T gate among allowable edge transformations could enable additional node merges,",
          { see: "limdd-compression" },
          " and what mathematical complications it would introduce. Our symposium slides and poster explain merging conditions and the challenge of finding stabilizers under the enlarged transformation group.",
          { see: "limdd-stabilizers" },
          " My teammates and I presented these materials at the Do Quantum x Math Quantum Symposium in May 2026.",
        ],
        analytical: [
          "This project deepened my theoretical reasoning about quantum computing. I had to understand how the structure of a quantum state determines whether two subgraphs can be represented by the same node,",
          { see: "limdd-merge-candidates" },
          " and why a promising new gate can make the merging procedure harder to compute.",
          { see: "limdd-stabilizers" },
          " Reading research literature and discussing definitions taught me to justify claims. Preparing slides and a poster added a different challenge, as I needed to communicate a mathematical problem through diagrams and explanations that an audience could follow without first knowing every detail of LIMDDs.",
          { see: "limdd-comparison" },
          " The experience also introduced me to collaborative research, where asking precise questions and responding to feedback are essential parts of making progress. Although the proposed T-gate extension does not itself establish a measured simulation speedup, the work demonstrates my developing strengths in theoretical analysis, teamwork, and communicating open research problems.",
        ],
      },
      // Details cropped from the symposium poster, shown beside the statement.
      details: [
        {
          id: "limdd-merge-steps",
          type: "image",
          src: "assets/limdd/details/merge-steps.jpg",
          size: [660, 285],
          title: "Steps reducing the size of a LIMDD",
          alt: "Poster diagram: a decision diagram over several qubits shrinks step by step as nodes with equivalent subgraphs are merged.",
          caption: "Detail from the symposium poster: a decision diagram shrinking as equivalent nodes are merged.",
        },
        {
          id: "limdd-compression",
          type: "image",
          src: "assets/limdd/details/compression.jpg",
          size: [600, 341],
          title: "Pauli-LIMDD to ⟨X,Y,T⟩-LIMDD",
          alt: "Poster diagram compressing a Pauli-LIMDD into an ⟨X,Y,T⟩-LIMDD with fewer nodes, with the local maps written on the edges.",
          caption: "Detail from the symposium poster: a worked example of the extra merging the T gate could allow. A conceptual example, not a measured result.",
        },
        {
          id: "limdd-stabilizers",
          type: "image",
          src: "assets/limdd/details/stabilizers.jpg",
          size: [600, 222],
          title: "New challenge: finding stabilizer groups",
          alt: "Poster excerpt titled New Challenge: finding stabilizers groups, with the conditions two nodes must satisfy to be merged.",
          caption: "Detail from the symposium poster: the stabilizer groups that must be found before nodes can be merged, which becomes harder once T is allowed.",
        },
        {
          id: "limdd-merge-candidates",
          type: "image",
          src: "assets/limdd/details/merge-candidates.jpg",
          size: [330, 200],
          title: "Merge candidates",
          alt: "Poster diagram of two nodes, v0 and v1, whose subgraphs are candidates to be represented by a single node.",
          caption: "Detail from the symposium poster: nodes v0 and v1 are candidates to be merged into one.",
        },
        {
          id: "limdd-comparison",
          type: "image",
          src: "assets/limdd/details/comparison.jpg",
          size: [655, 300],
          title: "QMDD, Pauli-LIMDD, ⟨X,Y,T⟩-LIMDD",
          alt: "Three decision diagrams side by side for the same state: a QMDD, a smaller Pauli-LIMDD, and a still smaller ⟨X,Y,T⟩-LIMDD.",
          caption: "Detail from the symposium poster: one state drawn as three kinds of decision diagram.",
        },
      ],
      role: [
        "Studied LIMDD representations, gate actions, and the conditions under which nodes can merge.",
        "Investigated whether adding the T gate to the allowed edge transformations could enable additional merges, and the complications it introduces.",
        "Created the poster and slides with Killian Aubry and Benjamin Sadorra, and presented them at the Do Quantum x Math Quantum Symposium in May 2026.",
      ],
      media: [
        {
          heading: "Symposium poster",
          items: [
            {
              type: "image",
              src: "assets/limdd/symposium-poster.png",
              thumb: "assets/limdd/thumbs/symposium-poster.jpg",
              size: [1365, 2048],
              title: "Simulation with Decision Diagrams",
              alt: "Tall purple-and-white research poster titled Simulation with Decision Diagrams, featuring merging graphs, stabilizer equations, Bloch sphere diagrams, and comparisons of decision-diagram compression.",
              caption: "Symposium poster by Killian Aubry, Noah Hellerslia, and Benjamin Sadorra, May 2026.",
            },
          ],
        },
        {
          heading: "Documents",
          items: [
            {
              type: "pdf",
              src: "assets/limdd/Quantumquest Symposium Slides.pdf",
              preview: "assets/limdd/thumbs/symposium-slides.jpg",
              size: [900, 506],
              title: "Symposium slides (PDF)",
              alt: "Title slide from the Quantumquest symposium presentation on simulation with decision diagrams.",
              caption: "Slides from the Do Quantum x Math Quantum Symposium, May 2026.",
            },
          ],
        },
      ],
      links: [
        {
          label: "Symposium slides",
          url: "https://www.canva.com/design/DAHHyzEeZJk/g7SpT4qHTUoQELVYy79Spg/view",
          note: "Canva (public view).",
        },
        {
          label: "Original poster",
          url: "https://www.canva.com/design/DAHHtUDqJkE/JtuOwGOBm_gKuvyeMkx3FQ/view",
          note: "Canva (public view).",
        },
      ],
      credits: [
        "Poster and slides: Killian Aubry, Noah Hellerslia, and Benjamin Sadorra.",
        "Do Quantum @ UMD, theoretical research track, 2025–2026.",
        "Presented at the Do Quantum x Math Quantum Symposium, May 2026.",
      ],
    },
    {
      id: "games",
      shortTitle: "Card Games",
      title: "Building Connections: Freaky Tiki and Golf Card Games",
      teaser: "A published online card game, and a second one still in development.",
      status: "Freaky Tiki is published and playable online. Golf is in development, with no public link yet.",
      cta: { label: "Play Freaky Tiki live", url: "https://freaky-tiki.onrender.com" },
      walkthrough: [
        {
          visual: "bored-friends",
          title: "Same games again",
          body: "My friends and I love card games. One day we were bored—we always played the same ones.",
        },
        {
          visual: "invent",
          title: "Three hours later",
          body: "I spent about three hours inventing and testing a fast-paced game. We called it Freaky Tiki, after a golf cart I saw at UMD.",
        },
        {
          visual: "friends-play",
          title: "It stuck",
          body: "The friends who helped make it kept playing—and a lot of my other friends liked it too.",
        },
        {
          visual: "spread",
          title: "Teaching friends",
          body: "Soon they were teaching their friends. The circle of players grew on its own.",
        },
        {
          visual: "digital",
          title: "From table to screen",
          body: "Seeing that energy, I turned Freaky Tiki into a multiplayer video game we could play online.",
        },
        {
          visual: "live-link",
          title: "Play it live",
          body: "Freaky Tiki has a permanent link now. Fair warning: it takes some time to learn, and the site is still under development.",
        },
        {
          visual: "golf",
          title: "And then Golf",
          body: "Building Freaky Tiki was so fun that I started turning another favorite—Golf, a game I didn’t invent—into software too.",
        },
        {
          visual: "learned",
          title: "What I learned",
          body: "I can use my computer science skills to pursue my passions and learn more skills like computer networking along the way.",
        },
      ],
      overview:
        "Two personal software projects outside my coursework: Freaky Tiki, which anyone can play online, and Golf, which is still being developed.",
      statement: {
        descriptive: [
          "Outside of my coursework and quantum computing research, I have worked on two card-game programming projects: Freaky Tiki and Golf. Freaky Tiki is a published online game that people can play at ",
          { text: "freaky-tiki.onrender.com", href: "https://freaky-tiki.onrender.com" },
          "; Golf is a separate project that is still under development. I chose these projects because card games are a personal interest and offered an opportunity to build something I could share beyond a classroom assignment. Programming their gameplay required me to translate rules and player decisions into clear sequences of actions,",
          { see: "freaky-tiki-call" },
          " consider how a person experiences the interface,",
          { see: "golf-initial-peek" },
          " and revise the software as problems became apparent. The Freaky Tiki video shows a working game,",
          { see: "freaky-tiki-gameplay" },
          " while Golf's home-screen image documents a project still being developed.",
          { see: "golf-home-screen" },
        ],
        analytical: [
          "These projects demonstrate independent problem-solving, programming logic, debugging, and attention to user experience. They have also helped me build connections with other people. A card game is easy to introduce in conversation: rather than simply describing my technical interests, I can show something I made, invite someone to try it, and discuss what they think.",
          { see: "freaky-tiki-call" },
          " Sharing my games has created networking opportunities and encouraged me to explain programming decisions in language that does not require a computer science background. Feedback reminds me that technically correct software can still need improvements in usability. Developing Golf alongside an already published game reinforces that software is iterative and that different projects can be at different stages.",
          { see: "golf-call" },
          " As I move toward a career in quantum algorithms, I want to keep building work that is rigorous enough to trust and approachable enough to spark conversation and collaboration.",
        ],
      },
      role: [
        "Programmed each game's rules and player decisions as clear sequences of actions, and built their interfaces.",
        "Shared the games with other people and gathered their feedback.",
        "Revised the software as problems became apparent, while continuing to develop Golf.",
      ],
      media: [
        {
          heading: "Freaky Tiki",
          badge: "Published",
          items: [
            {
              id: "freaky-tiki-gameplay",
              type: "video",
              src: "assets/games/freaky-tiki-gameplay.mp4",
              poster: "assets/games/thumbs/freaky-tiki-gameplay-poster.jpg",
              size: [960, 602],
              title: "Freaky Tiki gameplay",
              alt: "Recorded footage of the Freaky Tiki digital card game, approximately 44 seconds.",
              caption: "A 45-second recording of a Freaky Tiki game.",
            },
            {
              id: "freaky-tiki-call",
              type: "image",
              src: "assets/games/freaky-tiki-call.jpg",
              thumb: "assets/games/thumbs/freaky-tiki-call.jpg",
              size: [2048, 1285],
              title: "Calling “Freaky Tiki!”",
              alt: "Freaky Tiki table against four bots: each player's cards sit around a wooden table, a glowing tiki totem stands in the center, and FREAKY TIKI! is written across it in large green letters.",
              caption: "A FREAKY TIKI! call during a game against hard bots.",
            },
          ],
        },
        {
          heading: "Golf",
          badge: "In development",
          note: "Golf is still being developed and has no public link yet.",
          items: [
            {
              id: "golf-home-screen",
              type: "image",
              src: "assets/games/golf-home-screen.png",
              thumb: "assets/games/thumbs/golf-home-screen.jpg",
              size: [2048, 1285],
              title: "Golf home screen",
              alt: "Pixel-art Golf game home screen showing a nighttime golf course with trees, a moon, flags, a pond, and Play, Pond Minigames and Tutorial buttons.",
              caption: "The Golf home screen, from the game in development.",
            },
            {
              id: "golf-initial-peek",
              type: "image",
              src: "assets/games/golf-initial-peek.jpg",
              thumb: "assets/games/thumbs/golf-initial-peek.jpg",
              size: [2048, 1285],
              title: "Initial peek",
              alt: "Golf table: five players' card boards on rafts around a pond; the player's bottom two cards are face up, under the prompt “Memorize your bottom 2 cards, then press Ready”.",
              caption: "The opening Initial Peek: each player memorizes their bottom two cards, then presses Ready.",
            },
            {
              id: "golf-call",
              type: "image",
              src: "assets/games/golf-call.jpg",
              thumb: "assets/games/thumbs/golf-call.jpg",
              size: [2048, 1285],
              title: "Calling “Golf!”",
              alt: "Golf table with GOLF! in large letters over the draw and discard piles, and a banner reading “noah called GOLF! Everyone else gets 1 final turn!”",
              caption: "Calling GOLF! starts the final round: everyone else gets one final turn.",
            },
          ],
        },
      ],
      links: [
        {
          label: "Play Freaky Tiki live",
          url: "https://freaky-tiki.onrender.com",
          note: "The published game, playable in the browser.",
        },
        // TODO: add a Golf link here once the game is public.
        { label: "Golf", note: "In development; no public link yet." },
      ],
      credits: [
        "Freaky Tiki and Golf are personal projects, made outside my coursework.",
        // TODO: name any collaborators, playtesters, or art sources you'd like credited.
      ],
    },
  ],
};
