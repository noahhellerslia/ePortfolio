/* =====================================================================
   content.js — every piece of site copy, link, asset path, and alt text.
   Edit this file to change what the site says; logic lives in main.js.

   Rich text: wherever a "segments" array is accepted, each entry may be
     - a plain string
     - { text, href, title }   an inline link (href "#games" etc. = in-site)
     - { kbd }                 a keyboard key, e.g. { kbd: "Esc" }
     - { strong }              emphasized text
   ===================================================================== */

window.SITE = {
  meta: {
    siteTitle: "ePortfolio",
    // TODO: add your name; it is shown above the welcome heading and in the tab title when set.
    ownerName: "",
    tagline: "Computer Science · Quantum Science & Engineering · University of Maryland",
  },

  ui: {
    skipLink: "Skip to content",
    showAll: "Show all text",
    begin: "Begin",
    home: "Home",
    previous: "Previous",
    next: "Next",
    welcomeBubble: "Welcome",
    settingsLabel: "Site settings",
    nowViewing: "Now viewing:",
    toggles: {
      sound: { label: "Sound" },
      reducedMotion: { label: "Reduce motion" },
    },
  },

  /* ------------------------------------------------------------------
     Welcome scene. Paragraphs come from content/welcome.md, split into
     shorter paragraphs for the one-at-a-time reveal (wording unchanged).
     ------------------------------------------------------------------ */
  welcome: {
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
     Hub scene (built in Stage 3)
     ------------------------------------------------------------------ */
  hub: {
    heading: "Explore the field",
    intro: "Each stable excitation holds one artifact. Choose one to explore.",
  },

  /* ------------------------------------------------------------------
     Artifacts, in navigation order (Previous / Next follow this order).
     Section text, media, and links are filled in during Stage 4.
     ------------------------------------------------------------------ */
  artifacts: [
    {
      id: "lattice-qcd",
      shortTitle: "Lattice QCD",
      title: "Analyzing Matter: Pion and Kaon Lattice QCD",
      teaser: "Summer 2026 HPC internship: finding reliable signals in pion and kaon three-point functions.",
      // TODO (Stage 4): sections, media (assets/lattice-qcd/), links, credits
    },
    {
      id: "quantum-multiplication",
      shortTitle: "Constant Multiplication",
      title: "Reassessing Arithmetic: Mogensen's Constant Multipliers",
      teaser: "Re-examining reversible constant multipliers under modern gate decompositions.",
      // TODO (Stage 4): sections, media (assets/constant-multiplication/), links, credits
    },
    {
      id: "qfirenet",
      shortTitle: "QFireNet",
      title: "Reconstructing Models: QFireNet Quantum Circuits",
      teaser: "Hybrid quantum–classical wildfire segmentation, rebuilt from the original papers.",
      // TODO (Stage 4): sections, media (assets/qfirenet/), links, credits
    },
    {
      id: "limdd",
      shortTitle: "LIMDD",
      title: "Extending Simulation: T Gates in LIMDDs",
      teaser: "Could T gates let decision diagrams merge more nodes, and what would it cost?",
      // TODO (Stage 4): sections, media (assets/limdd/), links, credits
    },
    {
      id: "games",
      shortTitle: "Card Games",
      title: "Building Connections: Freaky Tiki and Golf Card Games",
      teaser: "A published online card game, and a second one still in development.",
      liveUrl: "https://freaky-tiki.onrender.com",
      media: [
        {
          type: "youtube",
          videoId: "Z3rfJsivcuk",
          title: "Freaky Tiki gameplay",
          // Shown until the visitor presses play, so YouTube loads nothing beforehand.
          poster: "assets/games/freaky-tiki-home.jpg",
          alt: "Freaky Tiki home screen: a pixel-art tiki lounge at night with a panel for joining a room or playing against bots.",
        },
        {
          type: "image",
          src: "assets/games/golf-world-map.png",
          alt: "Golf in-development artwork: a pixel-art course map with fairways, sand traps, a pond, a creek, and a clubhouse.",
        },
        {
          type: "image",
          src: "assets/games/golf-big-course.png",
          alt: "Golf in-development artwork: a large pixel-art course with many greens surrounding a central pond.",
        },
        {
          type: "image",
          src: "assets/games/golf-pond-table.png",
          alt: "Golf in-development artwork: a pond with lily pads used as a play table.",
        },
        // TODO: add the Golf home-screen screenshot mentioned in your statement, e.g. assets/games/golf-home.png
      ],
    },
  ],
};
