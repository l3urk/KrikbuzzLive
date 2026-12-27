// Reuse Gemini prose only when the entire scoring outcome matches.
// Remove the original player names before binding the current delivery's names.
export function outcome(e) {
  return JSON.stringify([
    e.kind,
    e.runs,
    e.extras,
    e.totalRuns,
    e.dismissal,
    e.isLegal,
    e.wicket,
  ]);
}
export function anonymize(e, line) {
  if ([...line.matchAll(/\d+/g)].some(([n]) => Number(n) !== e.totalRuns))
    return null;
  const text = line
    .replace(
      /\d+/g,
      (n) => ["zero", "one", "two", "three", "four", "five", "six"][n] || n,
    )
    .replaceAll(e.batter, "{BAT}")
    .replaceAll(e.bowler, "{BOWL}");
  if (!text.includes("{BAT}") || !text.includes("{BOWL}")) return null;
  if (
    /\d|\b(over|innings|target|consecutive|again|another|previous|last|first|second|third|chase|score|now|partnership|lead|free hit|hat.trick|total)\b/i.test(
      text,
    )
  )
    return null;
  if (
    /\b(?:cover drive|pull shot|sweep|hook shot|square leg|midwicket|long on|long off|third man|fine leg|deep cover|edge|edged|flick|flicked|smash|smashed|loft|lofted|straight drive|outside off|inside edge|over the rope|into the stands)\b/i.test(
      text,
    )
  )
    return null;
  const bare = text.replaceAll("{BAT}", "").replaceAll("{BOWL}", "");
  if (/[A-Z][a-z]+ [A-Z][a-z]+|[{}]/.test(bare)) return null;
  if (
    e.wicket &&
    (!text.toLowerCase().includes(e.dismissal) || /zero|duck/i.test(text))
  )
    return null;
  if (
    !e.wicket &&
    /stumped|caught|bowled out|dismissed|wicket|run out|lbw/i.test(text)
  )
    return null;
  if (e.kind !== "normal" && /zero/i.test(text)) return null;
  if (
    e.kind !== "normal" &&
    !text
      .toLowerCase()
      .replaceAll("-", " ")
      .includes(e.kind.replaceAll("-", " "))
  )
    return null;
  if (!e.wicket && e.kind === "normal") {
    const words = {
      0: /\b(dot|zero runs|no run|no runs|nothing)\b/i,
      1: /\b(single|one run)\b/i,
      2: /\b(two|couple|double)\b/i,
      3: /\bthree\b/i,
      4: /\b(four|boundary)\b/i,
      6: /\bsix\b/i,
    };
    if (
      !words[e.runs]?.test(text) ||
      Object.entries(words).some(
        ([n, re]) => Number(n) !== e.runs && re.test(text),
      )
    )
      return null;
  }
  return text;
}
export function cachedLines(db, hub) {
  let cache = null,
    refreshed = 0,
    busy = false;
  return async function fill() {
    if (busy) return;
    busy = true;
    try {
      if (!cache || Date.now() - refreshed > 60000) {
        const next = new Map();
        const examples = await db.query(
          "select event,line from balls join commentary using(match_id,seq) where generated and not reused order by seq desc limit 3000",
        );
        for (const { event: e, line } of examples) {
          const pattern = anonymize(e, line);
          if (!pattern) continue;
          const k = outcome(e);
          if (!next.has(k)) next.set(k, new Set());
          next.get(k).add(pattern);
        }
        cache = next;
        refreshed = Date.now();
      }
      if (!cache.size) return;
      const rows = await db.query(
        "select event from balls join commentary using(match_id,seq) where not generated order by seq desc limit 600",
      );
      const batch = [];
      for (const { event: e } of rows) {
        const patterns = cache.get(outcome(e));
        if (!patterns) continue;
        const pattern = [...patterns][e.seq % patterns.size];
        batch.push({
          seq: e.seq,
          line: pattern
            .replaceAll("{BAT}", e.batter)
            .replaceAll("{BOWL}", e.bowler),
        });
        if (batch.length >= 350) break;
      }
      if (!batch.length) return;
      await db.tx(async (q) => {
        const updated = await q(
          `update commentary c set line=b.line,generated=true,reused=true from jsonb_to_recordset($1::jsonb) as b(seq int,line text) where c.seq=b.seq and match_id='demo' and not generated returning c.seq,c.line`,
          [JSON.stringify(batch)],
        );
        const recent = updated.filter(
          (row) => row.seq >= rows[0].event.seq - 80,
        );
        if (recent.length)
          await q(
            "insert into outbox(payload) select value from jsonb_array_elements($1::jsonb)",
            [
              JSON.stringify(
                recent.map((row) => ({
                  type: "commentary",
                  ...row,
                  generated: true,
                  reused: true,
                })),
              ),
            ],
          );
      });
      await hub.flush();
    } finally {
      busy = false;
    }
  };
}
