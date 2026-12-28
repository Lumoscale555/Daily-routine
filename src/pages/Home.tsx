import { useEffect, useState } from "react";
import { Icon } from "../icons";
import { Link } from "../router";
import { api } from "../store";
import { logOut, ThemeButton } from "../theme";

export default function Home() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const check = () => {
    setError("");
    api("session").then(() => setReady(true), (e: Error) => setError(e.message)); // not logged in: goes to /login
  };
  useEffect(check, []);
  if (!ready)
    return <div className="loading">{error ? <><p>{error}</p><button className="btn" onClick={check}>Try again</button></> : <p>Loading…</p>}</div>;
  return (
    <div className="home">
      <div className="home-top"><ThemeButton /><button className="btn quiet" onClick={logOut}>Log out</button></div>
      <div className="home-title"><h1>What do you want to open?</h1></div>
      <div className="home-cards">
        <Link href="/daily" className="app-card routine">
          <span className="avatar"><Icon name="today" size={30} /></span>
          <strong>Daily Routine</strong>
          <span>Tick your habits, write why you missed one, and see your charts and Gemini insights.</span>
          <b>Open <Icon name="right" size={16} /></b>
        </Link>
        <a href="/focus" className="app-card focus">
          <span className="avatar"><Icon name="clock" size={30} /></span>
          <strong>Daily Focus</strong>
          <span>Pick a task, choose how long, and work until the timer ends. Set weekly and monthly goals.</span>
          <b>Open <Icon name="right" size={16} /></b>
        </a>
      </div>
    </div>
  );
}
