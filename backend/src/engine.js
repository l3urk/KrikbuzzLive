import { randomUUID } from "node:crypto";
const teams = [
  [
    "Mumbai Tides",
    "Ayan Rao",
    "Dev Malik",
    "Neel Das",
    "Karan Roy",
    "Samir Khan",
    "Nikhil Sen",
    "Ved Iyer",
    "Rishi Dutt",
    "Harsh Soni",
    "Jay Gill",
    "Akash Shah",
  ],
  [
    "Delhi Kites",
    "Ishaan Dev",
    "Kabir Bose",
    "Arun Patel",
    "Abhay Mehra",
    "Anuj Kapoor",
    "Rahul Kale",
    "Vik Rao",
    "Dhruv Pal",
    "Anil Joshi",
    "Om Verma",
    "Raj Kale",
  ],
];
export const overs = (n) => Math.floor(n / 6) + "." + (n % 6);
export function start(prev) {
  const inning = prev?.innings === 1 ? 2 : 1;
  const [team, ...names] = teams[inning - 1],
    [opponent, ...bowlers] = teams[2 - inning];
  return {
    cycleId: inning === 1 ? randomUUID() : prev.cycleId,
    innings: inning,
    team,
    opponent,
    score: 0,
    wickets: 0,
    legal: 0,
    overs: "0.0",
    rate: 0,
    strike: 0,
    other: 1,
    overRuns: 0,
    started: false,
    freeHit: false,
    batters: names.map((name) => ({ name, runs: 0, balls: 0 })),
    bowlers: bowlers
      .slice(6)
      .map((name) => ({ name, wickets: 0, balls: 0, runs: 0 })),
    target: inning === 2 ? prev.score + 1 : null,
    done: false,
  };
}
export function roll(s, r = Math.random) {
  const n = r();
  if (n < 0.04) return { kind: "wide", extra: r() < 0.1 ? 2 : 1 };
  if (n < 0.06) return { kind: "no-ball", extra: 1, runs: r() < 0.5 ? 1 : 0 };
  if (n < 0.09) return { kind: r() < 0.5 ? "bye" : "leg-bye", extra: 1 };
  if (n < 0.14)
    return {
      dismissal: s.freeHit
        ? "run out"
        : ["caught", "bowled", "lbw", "run out", "stumped"][
            Math.floor(r() * 5)
          ],
    };
  return {
    runs:
      n < 0.39
        ? 0
        : n < 0.68
          ? 1
          : n < 0.78
            ? 2
            : n < 0.8
              ? 3
              : n < 0.94
                ? 4
                : 6,
  };
}
export function play(
  s,
  seq,
  { kind = "normal", extra = 0, runs = 0, dismissal = null },
) {
  const wide = kind === "wide",
    no = kind === "no-ball",
    isLegal = !wide && !no,
    wicket = !!dismissal;
  if (
    s.done ||
    !["wide", "normal", "no-ball", "bye", "leg-bye"].includes(kind) ||
    ![runs, extra].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    (kind === "normal" ? extra !== 0 : extra < 1) ||
    (kind !== "normal" && !no && runs) ||
    (wicket &&
      (!["bowled", "caught", "lbw", "run out", "stumped"].includes(dismissal) ||
        ((no || s.freeHit) && dismissal !== "run out") ||
        (wide && !["run out", "stumped"].includes(dismissal))))
  )
    throw Error("Invalid delivery");
  const over = Math.floor(s.legal / 6) + 1,
    ball = (s.legal % 6) + 1,
    totalRuns = runs + extra;
  const bat = s.batters[s.strike],
    bowl = s.bowlers[(over - 1) % 5];
  bat.runs += runs;
  if (!wide) bat.balls++;
  if (isLegal) {
    s.legal++;
    bowl.balls++;
  }
  bowl.runs += runs + (!isLegal ? extra : 0);
  s.score += totalRuns;
  s.overRuns += totalRuns;
  s.started = true;
  s.overs = overs(s.legal);
  s.rate = s.legal ? Number(((s.score * 6) / s.legal).toFixed(2)) : 0;
  s.freeHit = no || (!isLegal && s.freeHit);
  const swap = () => {
    [s.strike, s.other] = [s.other, s.strike];
  };
  if (wicket) {
    s.wickets++;
    bat.out = dismissal;
    if (dismissal !== "run out") bowl.wickets++;
    if (s.wickets < 10) s.strike = s.wickets + 1;
  }
  if ((totalRuns - Number(!isLegal)) % 2) swap();
  const endOver = isLegal && ball === 6,
    overRuns = s.overRuns;
  if (endOver) {
    swap();
    s.overRuns = 0;
    s.started = false;
  }
  s.done =
    s.wickets === 10 ||
    s.legal === 120 ||
    (s.target !== null && s.score >= s.target);
  if (s.done && s.innings === 2)
    s.result =
      s.score >= s.target
        ? s.team + " won by " + (10 - s.wickets) + " wickets"
        : s.score === s.target - 1
          ? "Match tied"
          : s.opponent + " won by " + (s.target - 1 - s.score) + " runs";
  const {
    cycleId,
    innings,
    score,
    wickets,
    overs: display,
    rate,
    team,
    done,
  } = s;
  return {
    type: "ball",
    matchId: "demo",
    cycleId,
    seq,
    innings,
    team,
    over,
    ball,
    runs,
    extras: extra,
    totalRuns,
    isLegal,
    wicket,
    kind,
    dismissal,
    batter: bat.name,
    bowler: bowl.name,
    score,
    wickets,
    overs: display,
    rate,
    endOver,
    overRuns,
    done,
  };
}
