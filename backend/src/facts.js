// Only compute from immutable deliveries or the matching committed scorecard.
// A question with an explicit innings must never silently use the current innings.
export function inningsNumber(q) {
  const innings = q.match(
    /\b(?:innings\s*(?:1|2|one|two)|(?:first|second|1st|2nd)\s+innings)\b/,
  );
  return innings ? (/first|1|one/.test(innings[0]) ? 1 : 2) : null;
}
export function deliveryFacts(q, balls, s, refusal) {
  const number = inningsNumber(q);
  const rows = number ? balls.filter((b) => b.innings === number) : balls;
  if (number && !rows.length) return refusal;
  const label = number ? " in innings " + number : " this match";
  const sum = (events, key) =>
    events.reduce((total, b) => total + (b[key] || 0), 0);
  const legal = (events) => events.filter((b) => b.isLegal).length;
  const wickets = (events) => events.filter((b) => b.wicket).length;
  const players = [
    ...new Set(rows.flatMap((b) => [b.batter, b.bowler]).filter(Boolean)),
  ];
  const named = players.filter((n) => {
    const i = q.indexOf(n.toLowerCase());
    return (
      i >= 0 &&
      !/[a-z]/.test(q[i - 1] || "") &&
      !/[a-z]/.test(q[i + n.length] || "")
    );
  });
  const askedPlayer = q.match(
    /\b(?:has|did|does|is|was)\s+([a-z]+ [a-z]+)\s+(?:score(?:d)?|take|taken|hit|bowled|conceded|faced|batting|bowling)\b/,
  );
  if (
    askedPlayer &&
    !named.length &&
    !/^(?:the |a |this |our |both |any |each |mumbai tides|delhi kites)/.test(
      askedPlayer[1],
    )
  )
    return refusal;
  if (named.length) {
    if (named.length !== 1) return refusal;
    const name = named[0];
    const batting = rows.filter((b) => b.batter === name);
    const bowling = rows.filter((b) => b.bowler === name);
    const hits = (runs) => batting.filter((b) => b.runs === runs).length;
    const runs = sum(batting, "runs");
    const faced = batting.filter((b) => b.kind !== "wide").length;
    const taken = bowling.filter(
      (b) => b.wicket && b.dismissal !== "run out",
    ).length;
    const conceded =
      sum(bowling, "runs") +
      sum(
        bowling.filter((b) => !b.isLegal),
        "extras",
      );
    if (/\b(wickets?|bowling|economy|conceded|bowled)\b/.test(q)) {
      if (!bowling.length) return refusal;
      const n = legal(bowling);
      return (
        name +
        " has " +
        taken +
        (taken === 1 ? " wicket for " : " wickets for ") +
        conceded +
        " runs from " +
        Math.floor(n / 6) +
        "." +
        (n % 6) +
        " overs" +
        label +
        (n ? ", economy " + ((conceded * 6) / n).toFixed(2) : "") +
        "."
      );
    }
    if (
      /\b(runs?|scored|score|batting|strike rate|balls faced|boundaries|fours|sixes|stats|figures)\b/.test(
        q,
      )
    ) {
      if (!batting.length) return refusal;
      return (
        name +
        " has " +
        runs +
        " runs from " +
        faced +
        " balls" +
        label +
        ", with " +
        hits(4) +
        " fours and " +
        hits(6) +
        " sixes" +
        (faced ? ", strike rate " + ((runs * 100) / faced).toFixed(2) : "") +
        "."
      );
    }
    return refusal;
  }
  if (
    /\b(?:highest.scoring|most expensive|best scoring|most runs in an|highest scoring) over\b/.test(
      q,
    )
  ) {
    const totals = new Map();
    for (const b of rows) {
      const key = b.innings + ":" + b.over;
      totals.set(key, (totals.get(key) || 0) + b.totalRuns);
    }
    const max = Math.max(...totals.values());
    return (
      "Highest-scoring over(s) so far: " +
      [...totals]
        .filter(([, runs]) => runs === max)
        .map(([key]) => {
          const [i, o] = key.split(":");
          return "innings " + i + " over " + o;
        })
        .join(", ") +
      " with " +
      max +
      " runs."
    );
  }
  const over = q.match(/\bover\s+(\d+)\b|\b(\d+)(?:st|nd|rd|th)? over\b/);
  if (over) {
    const n = Number(over[1] || over[2]);
    const inning = number || s.innings;
    const deliveries = rows.filter((b) => b.innings === inning && b.over === n);
    if (!deliveries.length) return refusal;
    return (
      "Innings " +
      inning +
      ", over " +
      n +
      ": " +
      sum(deliveries, "totalRuns") +
      " runs, " +
      wickets(deliveries) +
      (wickets(deliveries) === 1 ? " wicket from " : " wickets from ") +
      legal(deliveries) +
      " legal balls."
    );
  }
  if (/\b(?:extras|wides|no[ -]balls|leg[ -]byes|byes)\b/.test(q)) {
    return (
      sum(rows, "extras") +
      (sum(rows, "extras") === 1 ? " extra" : " extras") +
      label +
      ": " +
      ["wide", "no-ball", "bye", "leg-bye"]
        .map(
          (kind) =>
            sum(
              rows.filter((b) => b.kind === kind),
              "extras",
            ) +
            " " +
            kind +
            " runs",
        )
        .join(", ") +
      "."
    );
  }
  if (/\b(?:dot balls?|scoreless deliveries)\b/.test(q)) {
    return (
      rows.filter((b) => b.isLegal && b.totalRuns === 0).length +
      " dot balls" +
      label +
      "."
    );
  }
  const last = q.match(
    /\blast\s+(\d+|one|two|three|four|five|six|ten)\s+(?:balls?|deliveries)\b/,
  );
  if (last) {
    const count =
      Number(last[1]) ||
      { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 }[last[1]];
    if (count < 1 || count > 12) return refusal;
    const recent = rows.slice(-count);
    return (
      "Last " +
      recent.length +
      (recent.length === 1 ? " recorded delivery" : " recorded deliveries") +
      label +
      ": " +
      recent
        .map(
          (b) =>
            b.batter +
            " — " +
            (b.dismissal ||
              b.totalRuns + (b.totalRuns === 1 ? " run" : " runs")),
        )
        .join(" · ") +
      "."
    );
  }
  if (
    !number &&
    /^(?:who(?:'s| is) (?:batting|on strike)(?: now)?|(?:current )?batters)$/.test(
      q,
    )
  ) {
    if (s.done) return "The innings has ended.";
    if (!s.batters?.[s.strike] || !s.batters?.[s.other]) return refusal;
    return (
      s.batters[s.strike].name +
      " is on strike; " +
      s.batters[s.other].name +
      " is at the other end."
    );
  }
  if (
    number &&
    /\b(score|total|run rate|wickets|overs)\b/.test(q) &&
    !/\b(top|highest|most|best|leading|bowler|scorer|batter|boundary|boundaries)\b/.test(
      q,
    )
  ) {
    const b = rows.at(-1);
    if (!b.team || b.score === undefined) return refusal;
    return (
      b.team +
      " " +
      b.score +
      "/" +
      b.wickets +
      " in " +
      b.overs +
      " overs, run rate " +
      b.rate +
      "."
    );
  }
  return null;
}
