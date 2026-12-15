export const COPY = {
  education: {
    title: "Education & roots",
    cta: "Open notebook",
    desc: "Where I studied, what I taught myself, and where I come from.",
    eyebrow: "Notebook",
    slots: [
      {
        title: "University",
        img: "teacher",
        prompt: "[Author copy] Add the school, program, and a detail worth sharing.",
      },
      {
        title: "Self-taught path",
        img: "scientist",
        prompt: "[Author copy] Add what you learned on your own and how you got started.",
      },
      {
        title: "Languages & location",
        img: "bookhead",
        prompt: "[Author copy] Add the languages and places you want to share.",
      },
    ],
  },
  hobbies: {
    title: "Hobbies & off-screen",
    cta: "Open notebook",
    desc: "What I do away from the keyboard. Psst: hold ↑ at the wall.",
    eyebrow: "Notebook",
    slots: [
      {
        title: "Hobby 1",
        img: "belayer",
        prompt: "[Author copy] Name a hobby and describe what keeps you coming back.",
      },
      {
        title: "Hobby 2",
        img: "car",
        prompt: "[Author copy] Name another hobby and add a favorite moment or detail.",
      },
      {
        title: "Hobby 3",
        img: "reader",
        prompt: "[Author copy] Optional third hobby. Delete this card if two is enough.",
      },
    ],
  },
  drums: {
    title: "Drum kit",
    cta: "Sit down & play",
    desc: "Grab the sticks. Keys F D S A J K L, or tap the drums.",
  },
  tv: {
    title: "Band tapes",
    cta: "Watch tapes",
    desc: "Five VHS tapes, one VCR. Band videos, tracks and drum footage.",
  },
  door: { title: "Main hall", cta: "Go back", desc: "Back to the main scene." },
  // secrets (subtle: no floor marker, faint glint, counted in the HUD)
  reader: {
    title: "Reading nook",
    cta: "Peek",
    desc: "Someone is very into this book.",
    secret: true,
    found: [
      "Reading nook",
      "[Author copy] What you are reading right now, or the book you push on everyone.",
    ],
  },
  swing: {
    title: "Off the clock",
    cta: "Swing",
    desc: "A swing, inexplicably, in a loft.",
    secret: true,
    found: ["Wheee", "[Author copy] How you switch off after work."],
  },
  conspiracy: {
    title: "The rabbit hole",
    cta: "Investigate",
    desc: "Red string. Many sticky notes.",
    secret: true,
    found: ["The rabbit hole", "[Author copy] The niche topic you can talk about for an hour."],
  },
  car: {
    title: "Road trips",
    cta: "Honk",
    desc: "Keys are in the ignition.",
    secret: true,
    found: ["Beep beep", "[Author copy] A favourite road trip or place you keep going back to."],
  },
  hoops: {
    title: "Desk hoops",
    cta: "Shoot",
    desc: "Two points if it goes in.",
    secret: true,
    found: ["Swish!", "[Author copy] A sport you play or follow."],
  },
  rocket: {
    title: "Launch pad",
    cta: "Launch",
    desc: "Do not press the button.",
    secret: true,
    found: ["Liftoff", "[Author copy] A side project that launched (or spectacularly did not)."],
  },
} as const;
export const SECRET_IDS = [
  "reader",
  "swing",
  "conspiracy",
  "car",
  "hoops",
  "rocket",
  "konami",
] as const;
export const TITLE = {
  h: "About me",
  p: "The bits that don’t fit on a CV. Roam around — a few things are hiding.",
};
export const DRUMS = [
  { id: "crash", key: "A", cx: 52, cy: 58 },
  { id: "hihat", key: "S", cx: 38, cy: 150 },
  { id: "snare", key: "D", cx: 110, cy: 196 },
  { id: "kick", key: "F", cx: 210, cy: 250 },
  { id: "tom1", key: "J", cx: 168, cy: 112 },
  { id: "tom2", key: "K", cx: 252, cy: 112 },
  { id: "floor", key: "L", cx: 352, cy: 210 },
] as const;
export const TAPES: readonly { t: string; s: string; beat?: boolean }[] = [
  { t: "Band video 01", s: "[Venue · year]", beat: true },
  { t: "Track 01", s: "[Track title · credits]" },
  { t: "Drum cam", s: "[Session · date]", beat: true },
  { t: "Rehearsal tape", s: "[Room · year]" },
  { t: "Bloopers", s: "[Optional · keep it fun]" },
] as const;
export const HUD_COPY = {
  viewportLabel:
    "Personal scene. Use arrow keys to walk, Space to jump, Up to climb, E to interact.",
  jamHint: "Jam mode · keys on the drums · Esc to stand up",
  secretsTitle: "Secrets found",
  walkTo: "Walk to",
};
