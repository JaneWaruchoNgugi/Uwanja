import type { GameManifest } from "@uwanja/game-sdk";

/**
 * Game manifests: plain data, safe to import from server and client code.
 * The playable modules themselves are registered in GameRegistry.ts and
 * loaded on demand so the lobby never downloads 3D code it doesn't need.
 */
export const GAMES: GameManifest[] = [
  {
    id: "nganya-rush",
    title: "Nganya Rush: Nairobi Drift",
    tagline: "Race. Drift. Collect. Enjoy the Nairobi vibe!",
    summary: "High-speed matatu racing through Nairobi's highways!",
    description:
      "Pilot a fully-loaded matatu down a neon Nairobi highway. Weave through traffic, drift the marked bends, collect fares at every stage and hoot on the beat at each gate to build your multiplier.",
    category: "Arcade Racing",
    genres: ["Racing", "Arcade", "Kenya"],
    thumbnail: "/images/games/nganya-rush-card.webp",
    heroImage: "/images/games/nganya-rush-hero.webp",
    status: "available",
    releaseDate: "2026-12-18",
    accent: "#3ee63a",
    multiplayer: "shared-world",
    minPlayers: 1,
    maxPlayers: 16,
    previews: [
      { title: "Collect fares", body: "Slow down inside a stage zone to pick up waiting passengers. Blow through too fast and they'll wave you off." },
      { title: "Hoot on the beat", body: "Each gate pulses to the track's tempo. Hit the horn on the beat for Perfect or Good and grow your combo." },
      { title: "Drift the chevrons", body: "Hold the handbrake through marked zones to score drift points without losing the line." },
      { title: "Shared highway", body: "Other players on the same highway appear as ghost matatus in real time." },
    ],
    controls: [
      { action: "Accelerate", keys: "W / ↑" },
      { action: "Brake / reverse", keys: "S / ↓" },
      { action: "Steer", keys: "A D / ← →" },
      { action: "Handbrake drift", keys: "Space" },
      { action: "Horn (beat)", keys: "H / Enter" },
      { action: "Pause", keys: "Esc" },
    ],
  },
  {
    id: "hatari",
    title: "Hatari! Cash Out or Crash",
    tagline: "The matatu won't stop. Will you?",
    summary: "Bet demo KSh, ride the multiplier, cash out before the crash.",
    description:
      "A self-driving nganya tears down the Nairobi highway, drifting through traffic and picking up abiria at every stage. The multiplier climbs the whole way. Cash out before it crashes, or lose your stake. Demo KSh only: it has no cash value and can't be bought or withdrawn.",
    category: "Crash Game · Demo",
    genres: ["Crash", "Demo KSh", "18+"],
    thumbnail: "/images/games/hatari-card.webp",
    heroImage: "/images/games/hatari-hero.webp",
    status: "available",
    releaseDate: "2026-12-18",
    accent: "#ff3b4e",
    multiplayer: "solo",
    ranked: false,
    minPlayers: 1,
    maxPlayers: 1,
    previews: [
      { title: "Bet at the stage", body: "Place a demo KSh stake while abiria board. Set an auto cash-out if you like." },
      { title: "Ride the multiplier", body: "The matatu drives itself, weaving and drifting through traffic. The longer it survives, the higher the multiplier." },
      { title: "Cash out in time", body: "Hit Cash Out before it crashes into a car. Crash first and the stake is gone." },
      { title: "Provably fair", body: "Every crash point is fixed and hashed before betting opens, and you can verify it after the round." },
    ],
    controls: [
      { action: "Place bet / cash out", keys: "Space" },
    ],
  },
  {
    id: "mara-guardians",
    title: "Maasai Mara: Rift Valley Guardians",
    tagline: "Protect the plains. Guard the herds.",
    summary: "Track poachers, protect wildlife, save our heritage.",
    description:
      "A co-op conservation adventure across the Mara. Track herds by drone, read the weather, and work with your crew to protect wildlife through day and night.",
    category: "Co-op Adventure",
    genres: ["Adventure", "Co-op", "Wildlife"],
    thumbnail: "/images/games/mara-guardians-card.webp",
    heroImage: "/images/games/mara-guardians-hero.webp",
    status: "coming-soon",
    releaseDate: "2027-06-01",
    accent: "#ffc928",
    multiplayer: "co-op",
    minPlayers: 1,
    maxPlayers: 4,
    previews: [
      { title: "Drone patrols", body: "Fly survey routes over the plains to spot herds, poacher camps and injured animals." },
      { title: "Migration tracking", body: "Follow the wildebeest crossing and keep the river routes safe for the herd." },
      { title: "Living weather", body: "Storms roll off the escarpment and the savannah changes from golden dusk to starlit night." },
      { title: "Ranger crews", body: "Up to four players split roles: pilot, tracker, medic and spotter." },
    ],
  },
  {
    id: "lamu-traders",
    title: "Lamu Dhow & Monsoon Traders",
    tagline: "Ride the monsoon. Trade the coast.",
    summary: "Sail, trade and explore the Swahili coast.",
    description:
      "Sail a hand-built dhow along the Swahili coast. Read the monsoon winds, trade between island ports and weather the storms that come with the season.",
    category: "Sailing & Trade",
    genres: ["Adventure", "Trading", "Ocean"],
    thumbnail: "/images/games/lamu-traders-card.webp",
    heroImage: "/images/games/lamu-traders-hero.webp",
    status: "coming-soon",
    releaseDate: "2027-09-01",
    accent: "#4cc3ff",
    multiplayer: "shared-world",
    minPlayers: 1,
    maxPlayers: 8,
    previews: [
      { title: "Monsoon sailing", body: "Catch the kaskazi and kusi winds. Sail trim and current matter more than raw speed." },
      { title: "Island ports", body: "Trade spices, coral stone and cloth between ports, each with its own market and rumours." },
      { title: "Coastal storms", body: "Squalls build on the horizon. Reef the sail, ride the swell, or run for harbour." },
      { title: "Deep-water encounters", body: "Original sea creatures and shipwreck mysteries wait beyond the reef." },
    ],
  },
];

export function getGame(id: string): GameManifest | undefined {
  return GAMES.find((g) => g.id === id);
}
