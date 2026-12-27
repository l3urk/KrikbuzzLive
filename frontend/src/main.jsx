import { Alerts } from "./Alerts.jsx";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  Radio,
  ArrowUpRight,
  Send,
  MessageCircle,
  ChartNoAxesColumn,
  Trophy,
  Sparkles,
  X,
  LogOut,
  ChevronRight,
  Mic,
  Volume2,
  Activity,
} from "lucide-react";
import { api, useMatch } from "./client.js";
import "./style.css";
const label = (b) =>
  b.wicket
    ? "W"
    : b.kind === "wide"
      ? "Wd"
      : b.kind === "no-ball"
        ? "Nb"
        : b.totalRuns;
const cls = (b) =>
  b.wicket ? "out" : b.runs === 6 ? "six" : b.runs === 4 ? "four" : "";
const badge = (b) => (
  <b key={b.seq} className={"chip " + cls(b)}>
    {label(b)}
  </b>
);
function Account({ close, save }) {
  const [signup, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  async function send(e) {
    e.preventDefault();
    wait(true);
    warn("");
    try {
      save(
        await api(
          "/api/auth/" + (signup ? "signup" : "login"),
          Object.fromEntries(new FormData(e.target)),
        ),
      );
      close();
    } catch (err) {
      warn(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <dialog ref={ref} onCancel={close}>
      <button className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      <h2>{signup ? "Create your account" : "Welcome back"}</h2>
      <p>Join the chat and predict the next over.</p>
      <form onSubmit={send}>
        {signup && (
          <label>
            Name
            <input name="name" maxLength="60" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={72}
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder="At least 8 characters"
            required
          />
        </label>
        <button className="primary" disabled={busy}>
          {signup ? "Create account" : "Sign in"}
        </button>
      </form>
      <p role="alert">{error}</p>
      <button
        className="link"
        onClick={() => {
          toggle(!signup);
          warn("");
        }}
      >
        {signup ? "Already a fan? Sign in" : "New here? Create account"}
      </button>
    </dialog>
  );
}
function Score({ s, balls, status }) {
  const recent = balls
    .filter(
      (b) =>
        b.cycleId === s.cycleId &&
        b.innings === s.innings &&
        b.over === balls[0].over,
    )
    .reverse();
  const overTotal = recent.reduce((a, b) => a + b.totalRuns, 0);
  const batter = s.batters[s.strike],
    other = s.batters[s.other],
    bowler = s.bowlers[Math.floor(Math.min(119, s.legal) / 6) % 5];
  return (
    <section className="score">
      <svg aria-hidden="true" className="field" viewBox="0 0 420 420">
        <g stroke="currentColor" fill="none">
          <circle cx="210" cy="210" r="201" />
          <circle cx="210" cy="210" r="178" strokeDasharray="3 5" />
          <circle cx="210" cy="210" r="155" />
          <rect
            x="122"
            y="74"
            width="176"
            height="272"
            rx="88"
            strokeDasharray="6 6"
          />
          <path d="M180 125h60v170h-60zM169 142h82M169 278h82M210 142L115 38M210 142L364 255M210 142L291 42" />
          <path d="M210 142L65 305" stroke="#caff59" strokeWidth="3" />
        </g>
        <circle cx="65" cy="305" r="8" fill="#caff59" />
      </svg>
      <div className="row">
        <span className="tag">
          {status === "Live" ? "● LIVE" : status.toUpperCase()}
        </span>
        <span>
          T20 &nbsp; / &nbsp; {s.innings === 1 ? "1ST" : "2ND"} INNINGS
        </span>
      </div>
      <h2>
        {s.team} <small>vs {s.opponent}</small>
      </h2>
      <div className="numbers" aria-live="polite">
        <strong>
          {s.score}
          <i>/</i>
          {s.wickets}
        </strong>
        <span>
          {s.overs} <small>/ 20 ov</small>
        </span>
      </div>
      <div className="rates">
        CRR <b>{s.rate.toFixed(2)}</b>{" "}
        {s.target && (
          <>
            Target <b>{s.target}</b>
          </>
        )}
        {s.result ||
          (s.target && (
            <span>
              Need {Math.max(0, s.target - s.score)} off {120 - s.legal}
            </span>
          ))}
      </div>
      <div className="over">
        <span>OVER {recent[0]?.over || 1}</span>
        {recent.map(badge)}{" "}
        {Array.from(
          { length: Math.max(0, 6 - recent.filter((b) => b.isLegal).length) },
          (_, i) => (
            <i key={i} />
          ),
        )}
        <strong>
          {overTotal} {overTotal === 1 ? "run" : "runs"}
        </strong>
      </div>
      <div className="players">
        {[batter, other, bowler].map((p, i) => (
          <div key={i}>
            <small>{["On strike", "Non-striker", "Bowling"][i]}</small>
            <b>{p.name}</b>
            <span>
              {i === 2
                ? p.wickets + " / " + p.runs
                : p.runs + " (" + p.balls + ")"}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
function Feed({ balls, s, summary }) {
  const [tab, change] = useState("Commentary");
  return (
    <section className="card feed">
      <nav>
        {["Commentary", "Scorecard"].map((n) => (
          <button
            className={tab === n ? "selected" : ""}
            key={n}
            onClick={() => change(n)}
          >
            {n}
          </button>
        ))}
      </nav>
      {summary && (
        <details className="recap">
          <summary>✦ Latest innings recap · {summary.team}</summary>
          <ul>
            {summary.highlights.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      {tab === "Commentary" ? (
        <div>
          {balls.length === 0 && <p>Waiting for the first ball…</p>}
          {balls.map((b) => (
            <article key={b.seq}>
              <div>
                <b>
                  {b.over - 1}.{b.ball}
                </b>
                {badge(b)}
              </div>
              <div>
                <h4>
                  {b.bowler} to {b.batter}
                </h4>
                <p>{b.line || b.totalRuns + " runs"}</p>
                <small>
                  {b.reused
                    ? "✦ Gemini · cached"
                    : b.generated
                      ? "✦ Gemini"
                      : "Ball data"}{" "}
                  · {b.team} {b.score}/{b.wickets}
                </small>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="tables">
          <h3>{s.team}</h3>
          <table>
            <thead>
              <tr>
                <th>Batting</th>
                <th>R</th>
                <th>B</th>
                <th>SR</th>
              </tr>
            </thead>
            <tbody>
              {s.batters.map((p, i) => (
                <tr key={i}>
                  <td>
                    {p.name}
                    {s.strike === i ? " *" : ""}
                    <small>{p.out}</small>
                  </td>
                  <td>{p.runs}</td>
                  <td>{p.balls}</td>
                  <td>
                    {p.balls ? ((100 * p.runs) / p.balls).toFixed(1) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>{s.opponent}</h3>
          <table>
            <thead>
              <tr>
                <th>Bowling</th>
                <th>Ov</th>
                <th>R</th>
                <th>W</th>
              </tr>
            </thead>
            <tbody>
              {s.bowlers.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>
                    {Math.floor(p.balls / 6)}.{p.balls % 6}
                  </td>
                  <td>{p.runs}</td>
                  <td>{p.wickets}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
function Predict({ s, session, login, board }) {
  const [pick, choose] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  let over = Math.floor(s.legal / 6) + (s.started ? 2 : 1),
    innings = s.innings;
  if ((over > 20 || s.done) && innings === 1) {
    innings = 2;
    over = 1;
  }
  const id = [s.cycleId, innings, over, session?.user.id].join("/");
  useEffect(() => {
    choose(sessionStorage.getItem(id) || "");
    warn("");
  }, [id]);
  const [show, toggle] = useState(false);
  async function vote(bucket) {
    if (!session) return login();
    wait(true);
    try {
      await api(
        "/predictions",
        { innings, over, bucket, cycleId: s.cycleId },
        session.token,
      );
      sessionStorage.setItem(id, bucket);
      choose(bucket);
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="card predict">
      <h3>
        <ChartNoAxesColumn /> Predict the over
      </h3>
      {over > 20 || s.result ? (
        <p>Predictions reopen next match.</p>
      ) : (
        <>
          <p>
            How many runs in over {over}
            {innings !== s.innings ? " of the chase" : ""}?
          </p>
          <div className="choices">
            {["0-5", "6-10", "11+"].map((n) => (
              <button
                disabled={busy || !!pick}
                className={pick === n ? "picked" : ""}
                onClick={() => vote(n)}
                key={n}
              >
                {n}
              </button>
            ))}
          </div>
          <small role="status">
            {error ||
              (pick
                ? "Locked in · " + pick + " runs"
                : "Exact +10 pts  ·  Adjacent +3 pts")}
          </small>
        </>
      )}
      <Alerts session={session} login={login} cycle={s.cycleId} />
      <button
        className="leaders"
        onClick={() => toggle(!show)}
        aria-expanded={show}
      >
        <Trophy /> Leaderboard{" "}
        <ChevronRight style={{ transform: show ? "rotate(90deg)" : "" }} />
      </button>
      {show &&
        (board.length ? (
          board.map((r, i) => (
            <div className="rank" key={r.userId}>
              {i + 1}. {r.name} <b>{r.points} pts</b>
            </div>
          ))
        ) : (
          <p>Scores appear after a predicted over ends.</p>
        ))}
    </section>
  );
}
function Fans({ messages, login, session }) {
  const [ask, toggle] = useState(false),
    [answer, reply] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [input, type] = useState(""),
    [listening, setListening] = useState(false);
  const recognition = useRef(null);
  const bottom = useRef(),
    speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(() => {
    if (bottom.current) bottom.current.scrollTop = bottom.current.scrollHeight;
  }, [messages, ask]);
  useEffect(() => () => recognition.current?.abort(), []);
  async function send(text) {
    if (!ask && !session) return login();
    if (!text.trim() || busy) return;
    wait(true);
    warn("");
    try {
      const r = await api(
        ask ? "/ask" : "/chat",
        ask ? { question: text } : { text },
        session?.token,
      );
      if (ask) reply(r.answer);
      type("");
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  function voice() {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    warn("");
    const r = new speech();
    recognition.current = r;
    r.lang = "en-IN";
    r.interimResults = false;
    r.continuous = false;
    const done = () => {
      if (recognition.current === r) recognition.current = null;
      setListening(false);
    };
    r.onstart = () => setListening(true);
    r.onresult = (e) => type(e.results[0][0].transcript.slice(0, 250));
    r.onend = done;
    r.onerror = (e) => {
      if (e.error !== "aborted")
        warn("Microphone unavailable. Type your question below.");
      done();
    };
    try {
      r.start();
    } catch {
      done();
      warn("Microphone unavailable. Type your question below.");
    }
  }
  return (
    <section className="card fans">
      <nav>
        {["Fan chat", "Ask the match"].map((n, i) => (
          <button
            className={ask === !!i ? "selected" : ""}
            key={n}
            disabled={busy}
            onClick={() => {
              recognition.current?.abort();
              toggle(!!i);
              warn("");
              type("");
            }}
          >
            {i ? <Sparkles /> : <MessageCircle />}
            {n}
          </button>
        ))}
      </nav>
      {ask ? (
        <div className="ask">
          <p>Ask about this match’s recorded deliveries.</p>
          {[
            "Who is the top scorer?",
            "How many boundaries?",
            "What is the current run rate?",
            "How many extras?",
          ].map((q) => (
            <button key={q} onClick={() => send(q)}>
              {q}
            </button>
          ))}
          <p role="status">{busy ? "Checking the scorecard…" : answer}</p>
          {answer && window.speechSynthesis && (
            <button
              onClick={() => {
                speechSynthesis.cancel();
                speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
              }}
            >
              <Volume2 /> Listen
            </button>
          )}
        </div>
      ) : (
        <div className="chat" ref={bottom} role="log">
          {messages.length ? (
            messages.map((m) => (
              <div key={m.id}>
                <b>{m.name}</b>{" "}
                <small>
                  {new Date(m.at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </small>
                <p>{m.text}</p>
              </div>
            ))
          ) : (
            <p>No messages yet. Start the conversation.</p>
          )}
        </div>
      )}
      {listening && (
        <p role="status">
          Listening… Speak your cricket question, then review and send.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        {ask && speech && (
          <button
            type="button"
            aria-pressed={listening}
            aria-label={listening ? "Stop listening" : "Voice question"}
            onClick={voice}
          >
            <Mic />
          </button>
        )}
        <input
          aria-label={ask ? "Match question" : "Chat message"}
          value={input}
          onChange={(e) => type(e.target.value)}
          placeholder={ask ? "Ask a question…" : "Share your thoughts…"}
          maxLength={ask ? 250 : 400}
        />
        <button className="send" disabled={busy} aria-label="Send">
          <Send />
        </button>
      </form>
    </section>
  );
}
function App() {
  const { m, status, balls, messages, board, summary } = useMatch(),
    s = m?.state;
  const [session, save] = useState(null),
    [show, open] = useState(false);
  const login = () => open(true);
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            <Radio /> Krikbuzz <em>Live</em>
          </div>
          {session ? (
            <button onClick={() => save(null)}>
              {session.user.name}
              <LogOut />
            </button>
          ) : (
            <button onClick={login}>
              Sign in <ArrowUpRight />
            </button>
          )}
        </div>
      </header>
      <main className="wrap">
        <div className="title">
          <h1>Match centre</h1>
          <span>
            <Activity /> Simulated T20
          </span>
        </div>
        {status !== "Live" && (
          <div role="status" className="notice">
            {status}
            {s
              ? " · Last saved score, updates paused"
              : " · Waiting for the match server…"}
          </div>
        )}
        {s ? (
          <div className="gridbox">
            <Score s={s} balls={balls} status={status} />
            <aside>
              <Predict {...{ s, session, login, board }} />
              <Fans {...{ messages, session, login }} />
            </aside>
            <Feed {...{ s, balls, summary }} />
          </div>
        ) : (
          <div className="loading">Loading match data…</div>
        )}
      </main>
      {show && <Account close={() => open(false)} save={save} />}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
